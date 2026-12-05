import type { PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";
import type { TikTokClient } from "@/lib/tiktok/types";
import { closeExpiredCampaigns } from "@/server/campaigns/service";
import { captureSnapshots, processAllEarnings, releaseDue } from "@/server/earnings/service";
import { sendPendingCampaignEmails, type SendFn } from "@/server/community/campaign-emails";
import { pruneRateLimits } from "@/server/rate-limit";

/**
 * Jobs programados. Todos son idempotentes: se pueden correr en paralelo o repetir sin
 * pagar dos veces (snapshots únicos por hora, ganancias únicas por snapshot, claves del ledger).
 *
 *  snapshots  cada 6 h  → vistas + ganancias (y COMPLETED si se agota el escrow)
 *  close      diario    → cierra campañas vencidas, reembolsa el escrow y limpia límites viejos
 *  release    diario    → libera ganancias con la retención vencida y sin flags
 *  notify     diario    → correos de "campaña nueva" pendientes (respaldo del envío inmediato)
 */

export const JOB_NAMES = ["snapshots", "close", "release", "notify", "all"] as const;
export type JobName = (typeof JOB_NAMES)[number];

export type JobOptions = {
  tiktok: TikTokClient;
  holdDays: number;
  snapshotIntervalHours: number;
  now?: Date;
  /** Solo desarrollo: libera ignorando la fecha de retención (los flags se respetan). */
  ignoreHold?: boolean;
  /** Envío de correos (tests): por defecto SMTP. */
  sendEmail?: SendFn;
};

export async function runJob(name: JobName, opts: JobOptions, client: PrismaClient = db) {
  const now = opts.now ?? new Date();
  const out: Record<string, unknown> = {};
  if (name === "snapshots" || name === "all") {
    out.snapshots = await captureSnapshots(
      { tiktok: opts.tiktok, now, minIntervalHours: opts.snapshotIntervalHours },
      client,
    );
    out.earnings = await processAllEarnings({ now, holdDays: opts.holdDays }, client);
  }
  if (name === "close" || name === "all") {
    out.close = await closeExpiredCampaigns(now, client);
    out.rateLimitsPruned = await pruneRateLimits(now, client);
  }
  if (name === "release" || name === "all") {
    out.release = await releaseDue({ now, ignoreHold: opts.ignoreHold }, client);
  }
  if (name === "notify" || name === "all") {
    out.notify = await sendPendingCampaignEmails({ send: opts.sendEmail }, client);
  }
  return out;
}
