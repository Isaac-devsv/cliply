import type { Metadata } from "next";
import { CampaignWizard } from "@/components/campaigns/campaign-wizard";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { newCampaignInitial } from "@/lib/campaigns/form";
import { todayLocalInput } from "@/lib/dates";
import { getAdvertiserContext } from "@/server/campaigns/advertiser";
import { IdentityNotice } from "@/components/advertiser/identity-notice";

export const metadata: Metadata = { title: "Nueva campaña" };

export default async function NuevaCampanaPage() {
  const user = await requireRole("ADVERTISER");
  const ctx = await getAdvertiserContext(user.id);
  return (
    <>
      <PageHeader
        title="Nueva campaña"
        description="Seis pasos. Puedes guardar un borrador y terminarla después."
      />
      {!ctx.identityApproved && <IdentityNotice className="mb-6" />}
      <CampaignWizard
        initial={newCampaignInitial(
          ctx.vertical && ctx.verticals.includes(ctx.vertical) ? ctx.vertical : null,
        )}
        today={todayLocalInput()}
        verticals={ctx.verticals}
        political={ctx.political}
      />
    </>
  );
}
