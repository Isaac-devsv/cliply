import type { Earning, Prisma, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { calculateEarning } from "@/lib/earnings/calc";
import { FRAUD_THRESHOLD, scoreFraud } from "@/lib/earnings/fraud";
import { DomainError, NotFoundError } from "@/lib/errors";
import {
  accounts,
  getBalance,
  recordEarning,
  refundVoidedEarning,
  releaseEarning,
  voidEarning,
  withLedgerTx,
} from "@/lib/ledger";
import type { TikTokClient } from "@/lib/tiktok/types";
import { videoIdTimestamp } from "@/lib/tiktok/url";
import { getAccessToken } from "@/server/tiktok/accounts";

/**
 * Verificación de vistas y ganancias.
 *
 *  captureSnapshots ─▶ ViewSnapshot (uno por envío y hora: correrlo dos veces no duplica)
 *  processEarning   ─▶ Earning HOLDING + asiento CAMPAIGN_ESCROW → CLIPPER_HOLDING + PLATFORM_REVENUE
 *                      (uno por envío y snapshot: @@unique([submissionId, periodEnd]) + clave del ledger)
 *  releaseDue       ─▶ HOLDING vencidas sin flags abiertos → AVAILABLE
 *
 * Solo se paga con vistas que devolvió la API de TikTok (o el mock); nunca estimadas.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const CLOSED = ["COMPLETED", "CANCELLED"];

export function truncateToHour(d: Date): Date {
  return new Date(Math.floor(d.getTime() / HOUR) * HOUR);
}

type LockableTable = "Campaign" | "Submission" | "Earning" | "FraudFlag";

async function lockRow(tx: Prisma.TransactionClient, table: LockableTable, id: string) {
  // `table` es siempre un literal interno, nunca entrada del usuario.
  await tx.$queryRawUnsafe(`SELECT id FROM "${table}" WHERE id = $1 FOR UPDATE`, id);
}

// ─── Snapshots ────────────────────────────────────────────────────

export type SnapshotResult = {
  captured: number;
  duplicates: number;
  missing: number;
  accountErrors: number;
};

/** Consulta las vistas de todos los envíos aprobados de campañas activas. */
export async function captureSnapshots(
  deps: { tiktok: TikTokClient; now?: Date; minIntervalHours?: number },
  client: PrismaClient = db,
): Promise<SnapshotResult> {
  const now = deps.now ?? new Date();
  const capturedHour = truncateToHour(now);
  // Intervalo configurable (SNAPSHOT_INTERVAL_HOURS): se omiten envíos con un snapshot reciente.
  const cutoff = new Date(now.getTime() - (deps.minIntervalHours ?? 0) * HOUR + 60_000);
  const subs = await client.submission.findMany({
    where: {
      status: "APPROVED",
      campaign: { status: "ACTIVE" },
      socialAccount: { status: "ACTIVE" },
      externalVideoId: { not: null },
      ...(deps.minIntervalHours ? { snapshots: { none: { capturedAt: { gte: cutoff } } } } : {}),
    },
    select: { id: true, externalVideoId: true, socialAccountId: true },
  });

  const byAccount = new Map<string, typeof subs>();
  for (const s of subs) {
    const list = byAccount.get(s.socialAccountId) ?? [];
    list.push(s);
    byAccount.set(s.socialAccountId, list);
  }

  const result: SnapshotResult = { captured: 0, duplicates: 0, missing: 0, accountErrors: 0 };
  for (const [accountId, list] of byAccount) {
    const account = await client.socialAccount.findUnique({ where: { id: accountId } });
    if (!account) continue;
    let token: string;
    try {
      token = await getAccessToken(account, deps.tiktok, client);
    } catch {
      result.accountErrors += 1;
      continue;
    }
    for (let i = 0; i < list.length; i += 20) {
      const chunk = list.slice(i, i + 20);
      let videos;
      try {
        videos = await deps.tiktok.queryVideos(
          token,
          chunk.map((s) => s.externalVideoId!),
        );
      } catch (e) {
        console.error("[snapshots]", e instanceof Error ? e.name : "error");
        result.accountErrors += 1;
        continue;
      }
      const byVideo = new Map(videos.map((v) => [v.id, v]));
      const rows = chunk.flatMap((s) => {
        const v = byVideo.get(s.externalVideoId!);
        if (!v) {
          result.missing += 1; // borrado, privado o ya no es del clipero: no se paga
          return [];
        }
        return [
          {
            submissionId: s.id,
            viewCount: Math.max(0, Math.floor(v.viewCount)),
            likeCount: Math.max(0, Math.floor(v.likeCount)),
            capturedAt: now,
            capturedHour,
          },
        ];
      });
      if (rows.length) {
        const r = await client.viewSnapshot.createMany({ data: rows, skipDuplicates: true });
        result.captured += r.count;
        result.duplicates += rows.length - r.count;
      }
    }
  }
  return result;
}

// ─── Ganancias ────────────────────────────────────────────────────

export type ProcessResult =
  | { status: "created"; earning: Earning; flagged: boolean; completed: boolean }
  | { status: "exists"; earning: Earning }
  | { status: "skipped"; reason: string; completed?: boolean };

async function clipperAvgViewsPerHour(
  tx: Prisma.TransactionClient,
  clipperId: string,
  excludeSubmissionId: string,
): Promise<number | null> {
  const others = await tx.submission.findMany({
    where: { clipperId, status: "APPROVED", id: { not: excludeSubmissionId } },
    select: {
      externalVideoId: true,
      submittedAt: true,
      snapshots: { orderBy: { capturedAt: "desc" }, take: 1 },
    },
    take: 50,
  });
  const rates = others.flatMap((o) => {
    const snap = o.snapshots[0];
    if (!snap) return [];
    const created = videoIdTimestamp(o.externalVideoId ?? "");
    const start = created ? created * 1000 : o.submittedAt.getTime();
    const hours = Math.max(1, (snap.capturedAt.getTime() - start) / HOUR);
    return [snap.viewCount / hours];
  });
  return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
}

async function completeIfDrained(
  tx: Prisma.TransactionClient,
  campaignId: string,
  escrowAfter: number,
): Promise<boolean> {
  if (escrowAfter > 0) return false;
  const c = await tx.campaign.findUniqueOrThrow({ where: { id: campaignId } });
  if (c.status !== "ACTIVE") return false;
  await tx.campaign.update({ where: { id: campaignId }, data: { status: "COMPLETED" } });
  await audit(
    {
      actorId: null,
      action: "campaign.complete",
      entity: "Campaign",
      entityId: campaignId,
      data: { reason: "escrow_drained" },
    },
    tx,
  );
  return true;
}

/** Crea la ganancia del último snapshot de un envío. Idempotente. */
export async function processEarning(
  submissionId: string,
  opts: { now?: Date; holdDays: number },
  client: PrismaClient = db,
): Promise<ProcessResult> {
  const now = opts.now ?? new Date();
  const head = await client.submission.findUnique({
    where: { id: submissionId },
    select: { campaignId: true },
  });
  if (!head) throw new NotFoundError("El envío");

  return withLedgerTx(client, async (tx) => {
    // Orden de bloqueo fijo (campaña → envío) para serializar ganancias de la misma campaña.
    await lockRow(tx, "Campaign", head.campaignId);
    await lockRow(tx, "Submission", submissionId);
    const sub = await tx.submission.findUniqueOrThrow({
      where: { id: submissionId },
      include: {
        campaign: true,
        socialAccount: true,
        snapshots: { orderBy: { capturedAt: "desc" }, take: 1 },
      },
    });
    if (sub.status !== "APPROVED") return { status: "skipped", reason: "not_approved" };
    if (sub.campaign.status !== "ACTIVE") return { status: "skipped", reason: "campaign_inactive" };
    const snap = sub.snapshots[0];
    if (!snap) return { status: "skipped", reason: "no_snapshot" };

    const existing = await tx.earning.findUnique({
      where: { submissionId_periodEnd: { submissionId, periodEnd: snap.capturedHour } },
    });
    if (existing) return { status: "exists", earning: existing };

    const [agg, last] = await Promise.all([
      tx.earning.aggregate({
        where: { submissionId },
        _sum: { verifiedViews: true, grossCents: true },
      }),
      tx.earning.findFirst({ where: { submissionId }, orderBy: { periodEnd: "desc" } }),
    ]);
    const escrow = await getBalance(accounts.campaignEscrow(sub.campaignId), tx);
    const calc = calculateEarning({
      snapshotViews: snap.viewCount,
      accountedViews: agg._sum.verifiedViews ?? 0,
      accountedGrossCents: agg._sum.grossCents ?? 0,
      cpmCents: sub.campaign.cpmCents,
      perClipCapCents: sub.campaign.perClipCapCents,
      clipperShareBps: sub.campaign.clipperShareBps,
      escrowCents: escrow,
    });
    if (calc.grossCents <= 0) {
      const completed = await completeIfDrained(tx, sub.campaignId, escrow);
      return { status: "skipped", reason: calc.limitedBy ?? "no_new_views", completed };
    }

    const periodStart = last?.periodEnd ?? sub.reviewedAt ?? sub.submittedAt;
    const [otherUsers, otherCampaigns, avg] = await Promise.all([
      tx.submission.count({
        where: { externalVideoId: sub.externalVideoId, clipperId: { not: sub.clipperId } },
      }),
      tx.submission.count({
        where: {
          externalVideoId: sub.externalVideoId,
          clipperId: sub.clipperId,
          campaignId: { not: sub.campaignId },
        },
      }),
      clipperAvgViewsPerHour(tx, sub.clipperId, sub.id),
    ]);
    const fraud = scoreFraud({
      newViews: calc.newViews,
      periodHours: Math.max(1, (snap.capturedAt.getTime() - periodStart.getTime()) / HOUR),
      clipperAvgViewsPerHour: avg,
      accountAgeDays: (now.getTime() - sub.socialAccount.connectedAt.getTime()) / DAY,
      followerCount: sub.socialAccount.followerCount,
      totalViews: snap.viewCount,
      totalLikes: snap.likeCount,
      sameVideoOtherUsers: otherUsers,
      sameVideoOtherCampaigns: otherCampaigns,
    });

    const earning = await tx.earning.create({
      data: {
        submissionId,
        clipperId: sub.clipperId,
        periodStart,
        periodEnd: snap.capturedHour,
        verifiedViews: calc.newViews,
        grossCents: calc.grossCents,
        clipperCents: calc.clipperCents,
        platformCents: calc.platformCents,
        status: "HOLDING",
        releaseAt: new Date(now.getTime() + opts.holdDays * DAY),
        fraudScore: fraud.score,
      },
    });
    await recordEarning(
      {
        earningId: earning.id,
        campaignId: sub.campaignId,
        clipperId: sub.clipperId,
        clipperCents: earning.clipperCents,
        platformCents: earning.platformCents,
      },
      tx,
    );
    const flagged = fraud.score >= FRAUD_THRESHOLD;
    if (flagged) {
      await tx.fraudFlag.create({
        data: {
          submissionId,
          earningId: earning.id,
          reason: fraud.reasons.join(" · ").slice(0, 1000),
          severity: fraud.score >= 90 ? "HIGH" : "MEDIUM",
          score: fraud.score,
        },
      });
    }
    await audit(
      {
        actorId: null,
        action: "earning.create",
        entity: "Earning",
        entityId: earning.id,
        data: {
          submissionId,
          views: calc.newViews,
          grossCents: calc.grossCents,
          fraudScore: fraud.score,
          limitedBy: calc.limitedBy,
        },
      },
      tx,
    );
    const completed = await completeIfDrained(tx, sub.campaignId, escrow - calc.grossCents);
    return { status: "created", earning, flagged, completed };
  });
}

/** Procesa todos los envíos aprobados de campañas activas con snapshots. */
export async function processAllEarnings(
  opts: { now?: Date; holdDays: number },
  client: PrismaClient = db,
) {
  const subs = await client.submission.findMany({
    where: { status: "APPROVED", campaign: { status: "ACTIVE" }, snapshots: { some: {} } },
    select: { id: true },
    orderBy: { submittedAt: "asc" },
  });
  const summary = { created: 0, flagged: 0, existing: 0, skipped: 0, completedCampaigns: 0 };
  for (const s of subs) {
    const r = await processEarning(s.id, opts, client);
    if (r.status === "created") {
      summary.created += 1;
      if (r.flagged) summary.flagged += 1;
    } else if (r.status === "exists") summary.existing += 1;
    else summary.skipped += 1;
    if ("completed" in r && r.completed) summary.completedCampaigns += 1;
  }
  return summary;
}

// ─── Liberación ───────────────────────────────────────────────────

async function releaseOne(tx: Prisma.TransactionClient, earningId: string): Promise<boolean> {
  await lockRow(tx, "Earning", earningId);
  const e = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
  if (e.status !== "HOLDING") return false;
  await tx.earning.update({ where: { id: e.id }, data: { status: "AVAILABLE" } });
  if (e.clipperCents > 0) {
    await releaseEarning(
      { earningId: e.id, clipperId: e.clipperId, clipperCents: e.clipperCents },
      tx,
    );
  }
  return true;
}

/** Libera las ganancias vencidas sin flags de fraude abiertos en su envío. */
export async function releaseDue(
  opts: { now?: Date; ignoreHold?: boolean } = {},
  client: PrismaClient = db,
): Promise<{ released: number; blocked: number }> {
  const now = opts.now ?? new Date();
  const due = await client.earning.findMany({
    where: { status: "HOLDING", ...(opts.ignoreHold ? {} : { releaseAt: { lte: now } }) },
    select: {
      id: true,
      submission: { select: { fraudFlags: { where: { resolved: false }, select: { id: true } } } },
    },
  });
  let released = 0;
  let blocked = 0;
  for (const e of due) {
    if (e.submission.fraudFlags.length > 0) {
      blocked += 1;
      continue;
    }
    const ok = await withLedgerTx(client, async (tx) => {
      // Revalida bajo bloqueo: un flag pudo abrirse entre la consulta y ahora.
      await lockRow(tx, "Earning", e.id);
      const open = await tx.fraudFlag.count({
        where: { resolved: false, submission: { earnings: { some: { id: e.id } } } },
      });
      if (open > 0) return false;
      const done = await releaseOne(tx, e.id);
      if (done) {
        await audit(
          { actorId: null, action: "earning.release", entity: "Earning", entityId: e.id },
          tx,
        );
      }
      return done;
    });
    if (ok) released += 1;
  }
  return { released, blocked };
}

// ─── Decisiones de fraude (admin) ─────────────────────────────────

/** El admin revisó el flag y libera la ganancia marcada de inmediato. */
export async function releaseFlag(
  input: { flagId: string; adminId: string; note: string },
  client: PrismaClient = db,
) {
  const note = input.note.trim().slice(0, 500);
  return withLedgerTx(client, async (tx) => {
    await lockRow(tx, "FraudFlag", input.flagId);
    const flag = await tx.fraudFlag.findUnique({ where: { id: input.flagId } });
    if (!flag) throw new NotFoundError("La alerta");
    if (flag.resolved) throw new DomainError("RESOLVED", "Esta alerta ya fue resuelta");
    await tx.fraudFlag.update({
      where: { id: flag.id },
      data: {
        resolved: true,
        resolution: `Liberado: ${note || "revisado"}`,
        resolvedById: input.adminId,
        resolvedAt: new Date(),
      },
    });
    const released = flag.earningId ? await releaseOne(tx, flag.earningId) : false;
    await audit(
      {
        actorId: input.adminId,
        action: "fraud.release",
        entity: "FraudFlag",
        entityId: flag.id,
        data: { earningId: flag.earningId, released },
      },
      tx,
    );
    return { released };
  });
}

/**
 * El admin confirma el fraude: anula todas las ganancias en retención del envío (el dinero
 * vuelve al escrow, o al anunciante si la campaña ya cerró), rechaza el envío y cierra sus flags.
 */
export async function voidFlag(
  input: { flagId: string; adminId: string; note: string },
  client: PrismaClient = db,
) {
  const note = input.note.trim();
  if (note.length < 5 || note.length > 500) {
    throw new DomainError("INVALID_REASON", "Explica por qué se anula (5–500 caracteres)");
  }
  return withLedgerTx(client, async (tx) => {
    const flag = await tx.fraudFlag.findUnique({
      where: { id: input.flagId },
      include: { submission: { include: { campaign: true } } },
    });
    if (!flag) throw new NotFoundError("La alerta");
    const sub = flag.submission;
    await lockRow(tx, "Campaign", sub.campaignId);
    await lockRow(tx, "Submission", sub.id);
    await lockRow(tx, "FraudFlag", flag.id);
    const fresh = await tx.fraudFlag.findUniqueOrThrow({ where: { id: flag.id } });
    if (fresh.resolved) throw new DomainError("RESOLVED", "Esta alerta ya fue resuelta");

    const campaign = await tx.campaign.findUniqueOrThrow({ where: { id: sub.campaignId } });
    const holding = await tx.earning.findMany({
      where: { submissionId: sub.id, status: "HOLDING" },
    });
    let voidedCents = 0;
    for (const e of holding) {
      await lockRow(tx, "Earning", e.id);
      await tx.earning.update({ where: { id: e.id }, data: { status: "VOIDED" } });
      await voidEarning(
        {
          earningId: e.id,
          campaignId: sub.campaignId,
          clipperId: e.clipperId,
          clipperCents: e.clipperCents,
          platformCents: e.platformCents,
        },
        tx,
      );
      if (CLOSED.includes(campaign.status)) {
        await refundVoidedEarning(
          {
            earningId: e.id,
            campaignId: sub.campaignId,
            advertiserId: campaign.advertiserId,
            amountCents: e.grossCents,
          },
          tx,
        );
      }
      voidedCents += e.grossCents;
    }
    await tx.fraudFlag.updateMany({
      where: { submissionId: sub.id, resolved: false },
      data: {
        resolved: true,
        resolution: `Anulado: ${note}`,
        resolvedById: input.adminId,
        resolvedAt: new Date(),
      },
    });
    await tx.submission.update({
      where: { id: sub.id },
      data: {
        status: "REJECTED",
        rejectionReason: `Fraude: ${note}`.slice(0, 500),
        reviewerId: input.adminId,
        reviewedAt: new Date(),
      },
    });
    await audit(
      {
        actorId: input.adminId,
        action: "fraud.void",
        entity: "FraudFlag",
        entityId: flag.id,
        data: { submissionId: sub.id, voided: holding.length, voidedCents },
      },
      tx,
    );
    return { voided: holding.length, voidedCents };
  });
}
