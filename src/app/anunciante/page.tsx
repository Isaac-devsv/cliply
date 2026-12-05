import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Megaphone, Plus, UserCheck } from "lucide-react";
import { Prisma } from "@prisma/client";
import { OnboardingChecklist } from "@/components/advertiser/onboarding-checklist";
import { KpiCard } from "@/components/advertiser/kpi-card";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { getBalancesByOwners } from "@/lib/ledger";
import { formatNumber, formatUSD } from "@/lib/money";
import { getDailyViews } from "@/server/stats/service";
import { isIdentityApproved } from "@/server/identity/service";

export const metadata: Metadata = { title: "Panel de anunciante" };
export const dynamic = "force-dynamic";

const FUNDED = new Set(["ACTIVE", "PAUSED", "COMPLETED"]);

export default async function AnunciantePage() {
  const user = await requireRole("ADVERTISER");
  const [profile, campaigns, identityApproved] = await Promise.all([
    db.advertiserProfile.findUnique({ where: { userId: user.id } }),
    db.campaign.findMany({ where: { advertiserId: user.id }, orderBy: { createdAt: "desc" } }),
    isIdentityApproved(user.id),
  ]);
  const ids = campaigns.map((c) => c.id);
  const [escrows, daily, spent, pendingApps, deposited, clips, spentByCampaign] = await Promise.all(
    [
      getBalancesByOwners("CAMPAIGN_ESCROW", ids),
      getDailyViews({ advertiserId: user.id }, 14),
      db.earning.aggregate({
        where: { status: { not: "VOIDED" }, submission: { campaign: { advertiserId: user.id } } },
        _sum: { grossCents: true, clipperCents: true, platformCents: true, verifiedViews: true },
      }),
      db.campaignApplication.count({
        where: { status: "PENDING", campaign: { advertiserId: user.id } },
      }),
      db.deposit.aggregate({
        where: { advertiserId: user.id, status: "CONFIRMED" },
        _sum: { amountCents: true },
      }),
      db.submission.groupBy({
        by: ["status"],
        where: { campaign: { advertiserId: user.id } },
        _count: { _all: true },
      }),
      ids.length === 0
        ? Promise.resolve([] as { campaignId: string; cents: bigint }[])
        : db.$queryRaw<{ campaignId: string; cents: bigint }[]>`
            SELECT s."campaignId", COALESCE(SUM(e."grossCents"), 0)::bigint AS cents
            FROM "Earning" e JOIN "Submission" s ON s.id = e."submissionId"
            WHERE e.status <> 'VOIDED' AND s."campaignId" IN (${Prisma.join(ids)})
            GROUP BY s."campaignId"`,
    ],
  );

  const inEscrow = campaigns.reduce((s, c) => s + (escrows.get(c.id) ?? 0), 0);
  const active = campaigns.filter((c) => c.status === "ACTIVE").length;
  const pendingFunding = campaigns.filter((c) => c.status === "PENDING_FUNDING").length;
  const gross = spent._sum.grossCents ?? 0;
  const paidViews = spent._sum.verifiedViews ?? 0;
  const clipCount = (s: string[]) =>
    clips.filter((c) => s.includes(c.status)).reduce((a, c) => a + c._count._all, 0);
  const approvedClips = clipCount(["APPROVED"]);
  const reviewClips = clipCount(["PENDING_AI", "PENDING_REVIEW", "FLAGGED"]);
  const spentMap = new Map(spentByCampaign.map((r) => [r.campaignId, Number(r.cents)]));

  const steps = [
    { label: "Cuenta creada", done: true },
    {
      label: "Verifica tu identidad",
      hint: "Trámite único, obligatorio para fondear. Tus datos se guardan cifrados.",
      href: "/anunciante/verificacion",
      done: identityApproved,
    },
    {
      label: "Crea tu primera campaña",
      hint: "La IA te ayuda a escribir el brief en minutos.",
      href: "/anunciante/campanas/nueva",
      done: campaigns.length > 0,
    },
    {
      label: "Fondea tu campaña",
      hint: "Por transferencia; el dinero queda en garantía hasta pagar vistas verificadas.",
      href: "/anunciante/pagos",
      done: (deposited._sum.amountCents ?? 0) > 0 || campaigns.some((c) => FUNDED.has(c.status)),
    },
    {
      label: "Recibe tu primer clip aprobado",
      hint: "Los cliperos publican en su TikTok y medimos las vistas con la API oficial.",
      href: "/anunciante/clips",
      done: approvedClips > 0,
    },
  ];

  const kpis = [
    {
      label: "CPM efectivo",
      value: paidViews > 0 ? formatUSD(Math.round((gross / paidViews) * 1000)) : "—",
      hint: "por mil vistas verificadas",
      help: "Lo que de verdad pagaste por cada mil vistas: total invertido ÷ vistas pagadas × 1,000.",
      accent: true,
    },
    {
      label: "Vistas verificadas",
      value: formatNumber(paidViews),
      hint: "pagadas, medidas con la API oficial",
      help: "Vistas de clips aprobados que ya se pagaron. Las medimos con la API oficial de TikTok, no las declara el clipero.",
    },
    {
      label: "Saldo en escrow",
      value: formatUSD(inEscrow),
      hint: "en garantía en tus campañas",
      help: "Dinero de tus campañas que aún no se ha usado. Lo que no se gaste vuelve a ti al cerrar la campaña.",
      link: { href: "/anunciante/pagos", label: "Fondear" },
    },
    {
      label: "Campañas activas",
      value: formatNumber(active),
      hint:
        pendingFunding > 0
          ? `${formatNumber(pendingFunding)} pendiente${pendingFunding === 1 ? "" : "s"} de fondeo`
          : "en curso ahora mismo",
      help: "Campañas abiertas a los cliperos. Las pendientes de fondeo se activan cuando confirmamos tu transferencia.",
    },
    {
      label: "Depositado",
      value: formatUSD(deposited._sum.amountCents ?? 0),
      hint: "transferencias confirmadas",
      help: "Total de tus transferencias que ya confirmamos.",
    },
    {
      label: "Pagado a cliperos",
      value: formatUSD(spent._sum.clipperCents ?? 0),
      hint: `de ${formatUSD(gross)} invertido`,
      help: "Parte de lo invertido que se acreditó a los cliperos por sus vistas verificadas.",
    },
    {
      label: "Comisión de Cliply",
      value: formatUSD(spent._sum.platformCents ?? 0),
      hint: "incluida en lo invertido",
      help: "La parte de lo invertido que corresponde a Cliply. Ya está incluida en tu CPM; no hay cobros aparte.",
    },
    {
      label: "Clips aprobados",
      value: formatNumber(approvedClips),
      hint: reviewClips > 0 ? `${formatNumber(reviewClips)} en revisión` : "en todas tus campañas",
      help: "Clips que pasaron la revisión y suman vistas. Los que están en revisión aún no generan pagos.",
      link: { href: "/anunciante/clips", label: "Ver clips" },
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hola, ${user.name?.split(" ")[0] ?? "anunciante"}`}
        description={
          profile
            ? `${profile.companyName} · pagas solo por vistas verificadas, no por impresiones.`
            : "Pagas solo por vistas verificadas, no por impresiones."
        }
        actions={
          <Button asChild variant="brand" className="h-10">
            <Link href="/anunciante/campanas/nueva">
              <Plus /> Nueva campaña
            </Link>
          </Button>
        }
      />

      <div className="space-y-6">
        <OnboardingChecklist steps={steps} />

        {pendingApps > 0 && (
          <Link
            href="/anunciante/postulaciones"
            className="border-warning/50 bg-warning/10 hover:bg-warning/20 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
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

        <section aria-label="Resumen de tus campañas">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </dl>
        </section>

        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="views-title"
        >
          <div className="mb-4">
            <h2 id="views-title" className="font-semibold">
              Vistas verificadas por día
            </h2>
            <p className="text-muted-foreground text-sm">
              Todas tus campañas · últimos 14 días · medidas con la API oficial
            </p>
          </div>
          {campaigns.length === 0 ? (
            <div className="border-border flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-12 text-center">
              <Megaphone className="text-brand size-8" aria-hidden="true" />
              <p className="font-heading text-lg font-semibold">Tu distribución empieza aquí</p>
              <p className="text-muted-foreground max-w-md text-sm">
                Crea tu primera campaña: cuando sus clips sumen vistas verificadas, verás aquí cómo
                crecen día a día.
              </p>
              <Button asChild variant="brand" className="mt-1 h-10">
                <Link href="/anunciante/campanas/nueva">
                  <Plus /> Crear campaña
                </Link>
              </Button>
            </div>
          ) : (
            <DailyBarChart
              data={daily.map((d) => ({ day: d.day, value: d.views }))}
              format={formatNumber}
              label="Vistas verificadas"
              emptyText="Cuando tus campañas tengan clips aprobados, verás aquí sus vistas día a día."
            />
          )}
        </section>

        {campaigns.length > 0 && (
          <section aria-labelledby="recent-title">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="recent-title" className="text-lg font-semibold">
                Campañas recientes
              </h2>
              <Link
                href="/anunciante/campanas"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
              >
                Ver todas <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {campaigns.slice(0, 4).map((c) => {
                const used = spentMap.get(c.id) ?? 0;
                const pct = c.budgetCents > 0 ? Math.min(1, used / c.budgetCents) : 0;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/anunciante/campanas/${c.id}`}
                      className="border-border bg-card hover:border-foreground/30 focus-visible:ring-ring/50 block rounded-2xl border p-4 outline-none focus-visible:ring-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <CampaignStatusBadge status={c.status} />
                        <span className="text-muted-foreground text-xs">
                          {formatUSD(c.cpmCents)} por mil vistas
                        </span>
                      </div>
                      <p className="mt-2 truncate font-semibold">{c.title}</p>
                      <div className="text-muted-foreground mt-3 flex justify-between text-xs tabular-nums">
                        <span>{formatUSD(used)} usados</span>
                        <span>de {formatUSD(c.budgetCents)}</span>
                      </div>
                      <div
                        className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full"
                        role="progressbar"
                        aria-label={`Presupuesto usado de ${c.title}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(pct * 100)}
                      >
                        <div
                          className="bg-brand h-full rounded-full"
                          style={{ width: `${pct * 100}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
