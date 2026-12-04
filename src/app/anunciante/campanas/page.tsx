import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone, Plus } from "lucide-react";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatUSD } from "@/lib/money";

export const metadata: Metadata = { title: "Mis campañas" };
export const dynamic = "force-dynamic";

export default async function MisCampanasPage() {
  const user = await requireRole("ADVERTISER");
  const campaigns = await db.campaign.findMany({
    where: { advertiserId: user.id },
    orderBy: { createdAt: "desc" },
    include: { deposits: { where: { status: "PENDING" }, select: { id: true } } },
  });

  return (
    <>
      <PageHeader
        title="Mis campañas"
        actions={
          <Button asChild className="h-10">
            <Link href="/anunciante/campanas/nueva">
              <Plus /> Nueva campaña
            </Link>
          </Button>
        }
      />
      {campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="Aún no tienes campañas"
          description="Crea tu primera campaña: la IA te ayuda con el brief y pagas solo por vistas verificadas."
          action={
            <Button asChild className="h-11 px-5">
              <Link href="/anunciante/campanas/nueva">Crear campaña</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3">
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link
                href={`/anunciante/campanas/${c.id}`}
                className="border-border bg-card hover:border-foreground/30 focus-visible:ring-ring/50 flex flex-col gap-3 rounded-2xl border p-4 transition-colors outline-none focus-visible:ring-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CampaignStatusBadge status={c.status} />
                    {c.deposits.length > 0 && (
                      <span className="text-muted-foreground text-xs">Comprobante en revisión</span>
                    )}
                  </div>
                  <p className="truncate font-semibold">{c.title}</p>
                  <p className="text-muted-foreground text-sm">
                    {formatDate(c.startsAt)} – {formatDate(c.endsAt)}
                  </p>
                </div>
                <div className="text-sm sm:text-right">
                  <p className="font-heading text-lg font-semibold tabular-nums">
                    {formatUSD(c.budgetCents)}
                  </p>
                  <p className="text-muted-foreground">{formatUSD(c.cpmCents)} CPM</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
