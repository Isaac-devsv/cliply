import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { getBalancesByOwners } from "@/lib/ledger";
import { formatUSD } from "@/lib/money";

export const metadata: Metadata = { title: "Campañas" };
export const dynamic = "force-dynamic";

export default async function AdminCampanasPage() {
  await requireRole("ADMIN");
  const campaigns = await db.campaign.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { advertiser: { select: { email: true, advertiserProfile: true } } },
  });
  const escrows = await getBalancesByOwners(
    "CAMPAIGN_ESCROW",
    campaigns.map((c) => c.id),
  );

  return (
    <>
      <PageHeader title="Campañas" description="Todas las campañas de la plataforma." />
      {campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No hay campañas"
          description="Las campañas que creen los anunciantes aparecerán aquí."
        />
      ) : (
        <div className="border-border overflow-x-auto rounded-2xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">Campañas</caption>
            <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  Campaña
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Anunciante
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Estado
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Fechas
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Presupuesto
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Escrow
                </th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} className="border-border border-t">
                  <td className="px-4 py-2 font-medium">{c.title}</td>
                  <td className="text-muted-foreground px-4 py-2">
                    {c.advertiser.advertiserProfile?.companyName ?? c.advertiser.email}
                  </td>
                  <td className="px-4 py-2">
                    <CampaignStatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {formatDate(c.startsAt)} – {formatDate(c.endsAt)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{formatUSD(c.budgetCents)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {formatUSD(escrows.get(c.id) ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
