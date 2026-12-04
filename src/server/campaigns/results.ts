import type { PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";

/** Métricas de una campaña calculadas desde ganancias y snapshots (nunca guardadas). */
export async function getCampaignResults(campaignId: string, client: PrismaClient = db) {
  const [spent, clips, refunds] = await Promise.all([
    client.earning.aggregate({
      where: { submission: { campaignId }, status: { not: "VOIDED" } },
      _sum: { grossCents: true, verifiedViews: true },
    }),
    client.submission.findMany({
      where: { campaignId, status: "APPROVED" },
      orderBy: { submittedAt: "asc" },
      select: {
        id: true,
        videoUrl: true,
        externalVideoId: true,
        socialAccount: { select: { username: true } },
        snapshots: {
          orderBy: { capturedAt: "desc" },
          take: 1,
          select: { viewCount: true, capturedAt: true },
        },
        earnings: { where: { status: { not: "VOIDED" } }, select: { grossCents: true } },
      },
    }),
    client.ledgerEntry.aggregate({
      where: {
        amountCents: { lt: 0 },
        account: { type: "CAMPAIGN_ESCROW", ownerId: campaignId },
        transaction: { type: "REFUND" },
      },
      _sum: { amountCents: true },
    }),
  ]);
  const spentCents = spent._sum.grossCents ?? 0;
  const paidViews = spent._sum.verifiedViews ?? 0;
  return {
    spentCents,
    paidViews,
    /** CPM efectivo: gasto por cada mil vistas pagadas. */
    effectiveCpmCents: paidViews > 0 ? Math.round((spentCents * 1000) / paidViews) : null,
    refundedCents: -(refunds._sum.amountCents ?? 0),
    clips: clips.map((c) => ({
      id: c.id,
      videoUrl: c.videoUrl,
      username: c.socialAccount.username,
      views: c.snapshots[0]?.viewCount ?? 0,
      updatedAt: c.snapshots[0]?.capturedAt ?? null,
      spentCents: c.earnings.reduce((a, e) => a + e.grossCents, 0),
    })),
  };
}
