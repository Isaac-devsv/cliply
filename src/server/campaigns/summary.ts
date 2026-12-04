import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { describeAiError } from "@/lib/ai/client";
import {
  campaignSummarySchema,
  summarizeCampaign,
  type CampaignSummary,
  type SummaryModel,
} from "@/lib/ai/summary";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { accounts, getBalance } from "@/lib/ledger";
import { getDailyViews } from "@/server/stats/service";
import { getCampaignResults } from "./results";

/** Mínimo entre dos resúmenes de la misma campaña (protege el costo de la IA). */
export const SUMMARY_COOLDOWN_MS = 10 * 60 * 1000;

export function readSummary(value: unknown): CampaignSummary | null {
  const r = campaignSummarySchema.safeParse(value);
  return r.success ? r.data : null;
}

export async function generateCampaignSummary(
  input: { campaignId: string; advertiserId: string },
  deps: { model: SummaryModel | null; now?: Date },
  client: PrismaClient = db,
): Promise<{ summary: CampaignSummary; cached: boolean }> {
  const now = deps.now ?? new Date();
  const campaign = await client.campaign.findFirst({
    where: { id: input.campaignId, advertiserId: input.advertiserId },
  });
  if (!campaign) throw new NotFoundError("La campaña");

  const previous = readSummary(campaign.aiSummary);
  if (
    previous &&
    campaign.aiSummaryAt &&
    now.getTime() - campaign.aiSummaryAt.getTime() < SUMMARY_COOLDOWN_MS
  ) {
    return { summary: previous, cached: true };
  }

  const [results, escrow, daily, byStatus] = await Promise.all([
    getCampaignResults(campaign.id, client),
    getBalance(accounts.campaignEscrow(campaign.id), client),
    getDailyViews({ campaignId: campaign.id }, 14, now, client),
    client.submission.groupBy({
      by: ["status"],
      where: { campaignId: campaign.id },
      _count: { _all: true },
    }),
  ]);
  const count = (s: string[]) =>
    byStatus.filter((c) => s.includes(c.status)).reduce((a, c) => a + c._count._all, 0);
  const day = 86_400_000;

  const summary = await summarizeCampaign(
    {
      title: campaign.title,
      objective: campaign.objective,
      status: campaign.status,
      daysElapsed: Math.max(0, Math.floor((now.getTime() - campaign.startsAt.getTime()) / day)),
      daysRemaining: Math.max(0, Math.ceil((campaign.endsAt.getTime() - now.getTime()) / day)),
      budgetCents: campaign.budgetCents,
      spentCents: results.spentCents,
      escrowCents: escrow,
      paidViews: results.paidViews,
      cpmCents: campaign.cpmCents,
      effectiveCpmCents: results.effectiveCpmCents,
      clips: {
        approved: count(["APPROVED"]),
        pending: count(["PENDING_AI", "PENDING_REVIEW", "FLAGGED"]),
        rejected: count(["REJECTED"]),
      },
      topClips: [...results.clips]
        .sort((a, b) => b.views - a.views)
        .slice(0, 5)
        .map((c) => ({ username: c.username, views: c.views })),
      dailyViews: daily,
    },
    deps.model,
    { now, onError: (e) => console.error("[campaignSummary]", describeAiError(e)) },
  );

  await client.$transaction(async (tx) => {
    await tx.campaign.update({
      where: { id: campaign.id },
      data: { aiSummary: summary as unknown as Prisma.InputJsonValue, aiSummaryAt: now },
    });
    await audit(
      {
        actorId: input.advertiserId,
        action: "campaign.summary",
        entity: "Campaign",
        entityId: campaign.id,
        data: { source: summary.source },
      },
      tx,
    );
  });
  return { summary, cached: false };
}
