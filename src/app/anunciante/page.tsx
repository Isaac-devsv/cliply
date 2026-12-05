import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Megaphone, Plus, UserCheck } from "lucide-react";
import { FiscalNotice } from "@/components/advertiser/fiscal-notice";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { getBalancesByOwners } from "@/lib/ledger";
import { formatNumber, formatUSD } from "@/lib/money";
import { getDailyViews } from "@/server/stats/service";

export const metadata: Metadata = { title: "Panel de anunciante" };
export const dynamic = "force-dynamic";

export default async function AnunciantePage() {
  const user = await requireRole("ADVERTISER");
  const [profile, campaigns] = await Promise.all([
    db.advertiserProfile.findUnique({ where: { userId: user.id } }),
    db.campaign.findMany({ where: { advertiserId: user.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const [escrows, daily, spent, pendingApps] = await Promise.all([
    getBalancesByOwners(
      "CAMPAIGN_ESCROW",
      campaigns.map((c) => c.id),
    ),
    getDailyViews({ advertiserId: user.id }, 14),
    db.earning.aggregate({
      where: { status: { not: "VOIDED" }, submission: { campaign: { advertiserId: user.id } } },
      _sum: { grossCents: true, verifiedViews: true },
    }),
    db.campaignApplication.count({
      where: { status: "PENDING", campaign: { advertiserId: user.id } },
    }),
  ]);
  const inEscrow = campaigns.reduce((s, c) => s + (escrows.get(c.id) ?? 0), 0);
  const active = campaigns.filter((c) => c.status === "ACTIVE").length;
  const pending = campaigns.filter((c) => c.status === "PENDING_FUNDING").length;

  return (
    <>
      <PageHeader
        title={`Hola, ${user.name?.split(" ")[0] ?? "anunciante"}`}
        description={profile ? `Panel de ${profile.companyName}` : "Tu panel de anunciante"}
        actions={
          campaigns.length > 0 ? (
            <Button asChild className="h-10">
              <Link href="/anunciante/campanas/nueva">
                <Plus /> Nueva campaña
              </Link>
            </Button>
          ) : undefined
        }
      />
      {!profile?.fiscalCompletedAt && <FiscalNotice className="mb-6" />}
      {pendingApps > 0 && (
        <Link
          href="/anunciante/postulaciones"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 mb-6 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
        >
          <UserCheck className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <strong>{formatNumber(pendingApps)}</strong>{" "}
            {pendingApps === 1 ? "clipero quiere" : "cliperos quieren"} entrar a tus campañas
            confidenciales
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      {campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="Aún no tienes campañas"
          description="Crea tu primera campaña con un brief generado por IA, fondéala por transferencia y paga solo por vistas verificadas."
          action={
            <Button asChild className="h-11 px-5">
              <Link href="/anunciante/campanas/nueva">Crear mi primera campaña</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Campañas activas", formatNumber(active)],
              ["Pendientes de fondeo", formatNumber(pending)],
              ["Saldo en escrow", formatUSD(inEscrow)],
              ["Vistas pagadas", formatNumber(spent._sum.verifiedViews ?? 0)],
            ].map(([k, v]) => (
              <div key={k} className="border-border bg-card rounded-2xl border p-4">
                <dt className="text-muted-foreground text-sm">{k}</dt>
                <dd className="font-heading mt-1 text-2xl font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <section
            className="border-border bg-card rounded-2xl border p-5"
            aria-labelledby="views-title"
          >
            <h2 id="views-title" className="mb-4 font-semibold">
              Vistas verificadas por día{" "}
              <span className="text-muted-foreground text-sm font-normal">
                · todas tus campañas · 14 días · {formatUSD(spent._sum.grossCents ?? 0)} invertidos
                en total
              </span>
            </h2>
            <DailyBarChart
              data={daily.map((d) => ({ day: d.day, value: d.views }))}
              format={formatNumber}
              label="Vistas verificadas"
              emptyText="Cuando tus campañas tengan clips aprobados, verás aquí sus vistas día a día."
            />
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Campañas recientes</h2>
              <Link
                href="/anunciante/campanas"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
              >
                Ver todas <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {campaigns.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/anunciante/campanas/${c.id}`}
                    className="border-border bg-card hover:border-foreground/30 focus-visible:ring-ring/50 block rounded-2xl border p-4 outline-none focus-visible:ring-3"
                  >
                    <CampaignStatusBadge status={c.status} />
                    <p className="mt-2 truncate font-semibold">{c.title}</p>
                    <p className="text-muted-foreground text-sm">
                      {formatUSD(c.budgetCents)} · {formatUSD(c.cpmCents)} CPM
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
