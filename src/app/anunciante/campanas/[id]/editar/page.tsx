import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CampaignWizard } from "@/components/campaigns/campaign-wizard";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { campaignToInitial } from "@/lib/campaigns/form";
import { isEditable } from "@/lib/campaigns/status";
import { todayLocalInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { getAdvertiserContext } from "@/server/campaigns/advertiser";

export const metadata: Metadata = { title: "Editar campaña" };

export default async function EditarCampanaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("ADVERTISER");
  const { id } = await params;
  const campaign = await db.campaign.findFirst({ where: { id, advertiserId: user.id } });
  if (!campaign) notFound();
  const pending = await db.deposit.count({ where: { campaignId: id, status: "PENDING" } });
  if (!isEditable(campaign.status, pending > 0)) redirect(`/anunciante/campanas/${id}`);
  const ctx = await getAdvertiserContext(user.id, campaign.vertical);
  return (
    <>
      <PageHeader title="Editar campaña" description={campaign.title} />
      <CampaignWizard
        campaignId={campaign.id}
        initial={campaignToInitial(campaign)}
        today={todayLocalInput()}
        verticals={ctx.verticals}
        political={ctx.political}
      />
    </>
  );
}
