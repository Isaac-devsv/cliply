import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";
import { dailyViews, svDayKey, type DailyPoint } from "@/lib/stats/daily";

/** Vistas verificadas = último snapshot de cada clip aprobado. */
async function latestViewsBy(
  where: Prisma.Sql,
  client: PrismaClient,
): Promise<{ submissionId: string; views: number }[]> {
  const rows = await client.$queryRaw<{ submissionId: string; views: number }[]>`
    SELECT DISTINCT ON (vs."submissionId") vs."submissionId", vs."viewCount" AS views
    FROM "ViewSnapshot" vs
    JOIN "Submission" s ON s.id = vs."submissionId"
    WHERE ${where}
    ORDER BY vs."submissionId", vs."capturedAt" DESC`;
  return rows.map((r) => ({ submissionId: r.submissionId, views: Number(r.views) }));
}

export async function getClipperStats(
  clipperId: string,
  now = new Date(),
  client: PrismaClient = db,
) {
  const monthStart = new Date(now.getTime() - 30 * 86_400_000);
  const weekStart = new Date(now.getTime() - 7 * 86_400_000);
  const [views, byStatus, clipsMonth, clipsWeek, earned, earnedMonth, paid, campaigns] =
    await Promise.all([
      latestViewsBy(Prisma.sql`s."clipperId" = ${clipperId} AND s.status = 'APPROVED'`, client),
      client.submission.groupBy({ by: ["status"], where: { clipperId }, _count: { _all: true } }),
      client.submission.count({ where: { clipperId, submittedAt: { gte: monthStart } } }),
      client.submission.count({ where: { clipperId, submittedAt: { gte: weekStart } } }),
      client.earning.aggregate({
        where: { clipperId, status: { not: "VOIDED" } },
        _sum: { clipperCents: true, verifiedViews: true },
      }),
      client.earning.aggregate({
        where: { clipperId, status: { not: "VOIDED" }, createdAt: { gte: monthStart } },
        _sum: { clipperCents: true },
      }),
      client.payout.aggregate({
        where: { clipperId, status: "PAID" },
        _sum: { amountCents: true },
      }),
      client.submission.findMany({
        where: { clipperId, status: "APPROVED" },
        distinct: ["campaignId"],
        select: { campaignId: true },
      }),
    ]);
  const count = (s: string[]) =>
    byStatus.filter((c) => s.includes(c.status)).reduce((a, c) => a + c._count._all, 0);
  return {
    verifiedViews: views.reduce((a, r) => a + r.views, 0),
    paidViews: earned._sum.verifiedViews ?? 0,
    approvedClips: count(["APPROVED"]),
    pendingClips: count(["PENDING_AI", "PENDING_REVIEW", "FLAGGED"]),
    rejectedClips: count(["REJECTED"]),
    totalClips: byStatus.reduce((a, c) => a + c._count._all, 0),
    clipsMonth,
    clipsWeek,
    lifetimeEarnedCents: earned._sum.clipperCents ?? 0,
    monthEarnedCents: earnedMonth._sum.clipperCents ?? 0,
    paidOutCents: paid._sum.amountCents ?? 0,
    campaigns: campaigns.length,
  };
}

export type RankingRow = {
  userId: string;
  publicCode: string;
  name: string | null;
  image: string | null;
  username: string | null;
  views: number;
};

/** Top cliperos por vistas verificadas. Solo quienes no se ocultaron en Privacidad. */
export async function getClipperRanking(
  limit = 10,
  client: PrismaClient = db,
): Promise<RankingRow[]> {
  const rows = await client.$queryRaw<RankingRow[]>`
    WITH latest AS (
      SELECT DISTINCT ON (vs."submissionId") vs."submissionId", vs."viewCount"
      FROM "ViewSnapshot" vs
      ORDER BY vs."submissionId", vs."capturedAt" DESC
    )
    SELECT u.id AS "userId", u."publicCode", u.name, u.image,
           (SELECT sa.username FROM "SocialAccount" sa
             WHERE sa."clipperId" = u.id AND sa.status = 'ACTIVE'
             ORDER BY sa."connectedAt" DESC LIMIT 1) AS username,
           COALESCE(SUM(l."viewCount"), 0)::bigint AS views
    FROM "User" u
    JOIN "Submission" s ON s."clipperId" = u.id AND s.status = 'APPROVED'
    JOIN latest l ON l."submissionId" = s.id
    WHERE u."showInRanking" = true
    GROUP BY u.id
    ORDER BY views DESC, u."publicCode" ASC
    LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, views: Number(r.views) }));
}

/** Vistas por día de los clips aprobados que cumplan el filtro. */
export async function getDailyViews(
  filter: { campaignId?: string; clipperId?: string; advertiserId?: string },
  days = 14,
  now = new Date(),
  client: PrismaClient = db,
): Promise<DailyPoint[]> {
  const snapshots = await client.viewSnapshot.findMany({
    where: {
      submission: {
        status: "APPROVED",
        ...(filter.campaignId ? { campaignId: filter.campaignId } : {}),
        ...(filter.clipperId ? { clipperId: filter.clipperId } : {}),
        ...(filter.advertiserId ? { campaign: { advertiserId: filter.advertiserId } } : {}),
      },
      capturedAt: { lte: now },
    },
    select: { submissionId: true, viewCount: true, capturedAt: true },
    orderBy: { capturedAt: "asc" },
  });
  return dailyViews(snapshots, days, now);
}

/** Ganancias netas del clipero por día (centavos), por fecha de acreditación. */
export async function getDailyEarnings(
  clipperId: string,
  days = 30,
  now = new Date(),
  client: PrismaClient = db,
): Promise<DailyPoint[]> {
  const since = new Date(now.getTime() - (days + 1) * 86_400_000);
  const rows = await client.earning.findMany({
    where: { clipperId, status: { not: "VOIDED" }, createdAt: { gte: since, lte: now } },
    select: { clipperCents: true, createdAt: true },
  });
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) keys.push(svDayKey(new Date(now.getTime() - i * 86_400_000)));
  const totals = new Map(keys.map((k) => [k, 0]));
  for (const r of rows) {
    const k = svDayKey(r.createdAt);
    if (totals.has(k)) totals.set(k, (totals.get(k) ?? 0) + r.clipperCents);
  }
  return keys.map((day) => ({ day, views: totals.get(day) ?? 0 }));
}

/** Desglose por campaña de lo que ganó el clipero. */
export async function getEarningsByCampaign(clipperId: string, client: PrismaClient = db) {
  const rows = await client.$queryRaw<
    { campaignId: string; title: string; cents: bigint; views: bigint; clips: bigint }[]
  >`
    SELECT c.id AS "campaignId", c.title,
           COALESCE(SUM(e."clipperCents"), 0)::bigint AS cents,
           COALESCE(SUM(e."verifiedViews"), 0)::bigint AS views,
           COUNT(DISTINCT e."submissionId")::bigint AS clips
    FROM "Earning" e
    JOIN "Submission" s ON s.id = e."submissionId"
    JOIN "Campaign" c ON c.id = s."campaignId"
    WHERE e."clipperId" = ${clipperId} AND e.status <> 'VOIDED'
    GROUP BY c.id, c.title
    ORDER BY cents DESC`;
  return rows.map((r) => ({
    campaignId: r.campaignId,
    title: r.title,
    cents: Number(r.cents),
    views: Number(r.views),
    clips: Number(r.clips),
  }));
}
