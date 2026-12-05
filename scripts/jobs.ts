/**
 * Corre los jobs en local sin pasar por HTTP.
 *
 *   pnpm jobs:run [snapshots|close|release|notify|all]   (por defecto: all)
 *
 * Opciones de desarrollo (bloqueadas en producción):
 *   --force-release      libera ganancias ignorando la retención (los flags de fraude se respetan)
 *   --advance-hours=N    simula que pasaron N horas (las vistas del mock crecen; útil para demos)
 *   --no-interval        ignora SNAPSHOT_INTERVAL_HOURS
 */
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getTrialBalance } from "@/lib/ledger";
import { getTikTokClient } from "@/lib/tiktok";
import { createMockTikTokClient } from "@/lib/tiktok/mock";
import { JOB_NAMES, runJob, type JobName } from "@/server/jobs";

async function main() {
  const args = process.argv.slice(2);
  const name = (args.find((a) => !a.startsWith("--")) ?? "all") as JobName;
  if (!JOB_NAMES.includes(name)) {
    console.error(`Job desconocido: ${name}. Opciones: ${JOB_NAMES.join(", ")}`);
    process.exit(1);
  }
  const forceRelease = args.includes("--force-release");
  const noInterval = args.includes("--no-interval");
  const advance = Number(args.find((a) => a.startsWith("--advance-hours="))?.split("=")[1] ?? 0);
  if ((forceRelease || advance || noInterval) && env.NODE_ENV === "production") {
    console.error("Las opciones de desarrollo no se pueden usar en producción.");
    process.exit(1);
  }
  if (!Number.isFinite(advance) || advance < 0 || advance > 24 * 90) {
    console.error("--advance-hours debe estar entre 0 y 2160");
    process.exit(1);
  }

  const now = new Date(Date.now() + advance * 3_600_000);
  const tiktok =
    advance && env.TIKTOK_MODE === "mock"
      ? createMockTikTokClient({ now: () => now.getTime() })
      : getTikTokClient();

  const result = await runJob(name, {
    tiktok,
    holdDays: env.HOLD_DAYS,
    snapshotIntervalHours: noInterval ? 0 : env.SNAPSHOT_INTERVAL_HOURS,
    now,
    ignoreHold: forceRelease,
  });
  console.log(JSON.stringify({ job: name, at: now.toISOString(), ...result }, null, 2));

  const tb = await getTrialBalance();
  console.log(tb.balanced ? "✓ Ledger cuadrado (suma 0)" : "✗ El ledger NO cuadra");
  if (!tb.balanced) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
