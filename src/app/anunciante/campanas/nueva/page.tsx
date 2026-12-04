import type { Metadata } from "next";
import { CampaignWizard } from "@/components/campaigns/campaign-wizard";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { newCampaignInitial } from "@/lib/campaigns/form";
import { todayLocalInput } from "@/lib/dates";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Nueva campaña" };

export default async function NuevaCampanaPage() {
  const user = await requireRole("ADVERTISER");
  const profile = await db.advertiserProfile.findUnique({ where: { userId: user.id } });
  return (
    <>
      <PageHeader
        title="Nueva campaña"
        description="Seis pasos. Puedes guardar un borrador y terminarla después."
      />
      <CampaignWizard
        initial={newCampaignInitial(profile?.vertical ?? null)}
        today={todayLocalInput()}
      />
    </>
  );
}
