"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { env } from "@/lib/env";
import { getTikTokClient } from "@/lib/tiktok";
import { createMockTikTokClient } from "@/lib/tiktok/mock";
import { releaseFlag, voidFlag } from "@/server/earnings/service";
import { JOB_NAMES, runJob } from "@/server/jobs";
import { markPayoutProcessing, payPayout, rejectPayoutRequest } from "@/server/payouts/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+$/i);
const text = (fd: FormData, key: string) =>
  z
    .string()
    .max(600)
    .parse(fd.get(key) ?? "");

function revalidateMoney() {
  revalidatePath("/admin", "layout");
  revalidatePath("/clipero", "layout");
  revalidatePath("/anunciante", "layout");
}

// ─── Fraude ──────────────────────────────────────────────────────

export async function releaseFlagAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    await releaseFlag({
      flagId: idSchema.parse(fd.get("flagId")),
      adminId: admin.id,
      note: text(fd, "note"),
    });
    revalidateMoney();
    return { ok: true, message: "Ganancia liberada al disponible del clipero" };
  } catch (e) {
    return toActionError(e, "fraud.release");
  }
}

export async function voidFlagAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const r = await voidFlag({
      flagId: idSchema.parse(fd.get("flagId")),
      adminId: admin.id,
      note: text(fd, "note"),
    });
    revalidateMoney();
    return {
      ok: true,
      message: `Anulado: ${r.voided} ${r.voided === 1 ? "ganancia" : "ganancias"}; el dinero volvió a la campaña`,
    };
  } catch (e) {
    return toActionError(e, "fraud.void");
  }
}

// ─── Retiros ─────────────────────────────────────────────────────

export async function processingPayoutAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    await markPayoutProcessing({ payoutId: idSchema.parse(fd.get("payoutId")), adminId: admin.id });
    revalidateMoney();
    return { ok: true, message: "Retiro marcado en proceso" };
  } catch (e) {
    return toActionError(e, "payout.processing");
  }
}

export async function payPayoutAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    await payPayout({
      payoutId: idSchema.parse(fd.get("payoutId")),
      adminId: admin.id,
      reference: text(fd, "reference"),
    });
    revalidateMoney();
    return { ok: true, message: "Retiro marcado como pagado" };
  } catch (e) {
    return toActionError(e, "payout.pay");
  }
}

export async function rejectPayoutAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    await rejectPayoutRequest({
      payoutId: idSchema.parse(fd.get("payoutId")),
      adminId: admin.id,
      reason: text(fd, "reason"),
    });
    revalidateMoney();
    return { ok: true, message: "Retiro rechazado; el saldo volvió al disponible del clipero" };
  } catch (e) {
    return toActionError(e, "payout.reject");
  }
}

// ─── Herramientas de desarrollo ──────────────────────────────────

const devJobSchema = z.object({
  job: z.enum(JOB_NAMES),
  advanceHours: z.coerce.number().int().min(0).max(2160).default(0),
  forceRelease: z.boolean(),
});

/** Corre los jobs desde el panel (nunca en producción). */
export async function runJobsDevAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await assertRole("ADMIN");
    if (env.NODE_ENV === "production") {
      return { ok: false, message: "No disponible en producción." };
    }
    const input = devJobSchema.parse({
      job: fd.get("job"),
      advanceHours: fd.get("advanceHours") || 0,
      forceRelease: fd.get("forceRelease") === "on",
    });
    const now = new Date(Date.now() + input.advanceHours * 3_600_000);
    const tiktok =
      input.advanceHours && env.TIKTOK_MODE === "mock"
        ? createMockTikTokClient({ now: () => now.getTime() })
        : getTikTokClient();
    const result = await runJob(input.job, {
      tiktok,
      holdDays: env.HOLD_DAYS,
      snapshotIntervalHours: 0,
      now,
      ignoreHold: input.forceRelease,
    });
    revalidateMoney();
    const parts: string[] = [];
    const r = result as Record<string, Record<string, number> | undefined>;
    if (r.snapshots) parts.push(`${r.snapshots.captured} snapshots`);
    if (r.earnings)
      parts.push(`${r.earnings.created} ganancias (${r.earnings.flagged} con alerta)`);
    if (r.close) parts.push(`${r.close.closed} campañas cerradas`);
    if (r.release) parts.push(`${r.release.released} liberadas`);
    return { ok: true, message: `Listo: ${parts.join(", ") || "sin cambios"}` };
  } catch (e) {
    return toActionError(e, "jobs.dev");
  }
}
