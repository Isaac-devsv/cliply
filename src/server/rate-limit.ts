import "server-only";
import type { PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";
import { rateLimit as memoryRateLimit } from "@/lib/rate-limit";

/**
 * Límite de frecuencia persistente (ventana fija) en Postgres: vale para varias
 * instancias/serverless. Una sola sentencia atómica por intento. Si la base falla,
 * cae al límite en memoria del proceso (mejor que dejar pasar todo).
 */
export async function limit(
  key: string,
  max: number,
  windowMs: number,
  client: PrismaClient = db,
  now: Date = new Date(),
): Promise<boolean> {
  const cutoff = new Date(now.getTime() - windowMs);
  try {
    const rows = await client.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimitBucket" ("key", "windowStart", "count")
      VALUES (${key}, ${now}, 1)
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimitBucket"."windowStart" <= ${cutoff} THEN 1
                       ELSE "RateLimitBucket"."count" + 1 END,
        "windowStart" = CASE WHEN "RateLimitBucket"."windowStart" <= ${cutoff} THEN ${now}
                       ELSE "RateLimitBucket"."windowStart" END
      RETURNING "count"`;
    return Number(rows[0]?.count ?? 1) <= max;
  } catch {
    return memoryRateLimit(key, max, windowMs, now.getTime());
  }
}

/** Borra ventanas vencidas (lo llama el job diario). */
export async function pruneRateLimits(now = new Date(), client: PrismaClient = db) {
  const r = await client.rateLimitBucket.deleteMany({
    where: { windowStart: { lt: new Date(now.getTime() - 2 * 86_400_000) } },
  });
  return r.count;
}
