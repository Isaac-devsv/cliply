import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { selectClass } from "@/components/forms/field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { applyBps, formatNumber, formatUSD } from "@/lib/money";
import { VERTICAL_LABELS, VERTICALS } from "@/lib/validation/auth";
import { CONFIDENTIAL_ADVERTISER_LABEL, publicCampaignView } from "@/lib/campaigns/confidential";
import { getBalancesByOwners } from "@/lib/ledger";
import { ArrowRight, Lock } from "lucide-react";
import { TikTokIcon } from "@/components/brand/tiktok-icon";
import { Meter } from "@/components/ui/meter";
import { PillTabs } from "@/components/ui/pill-tabs";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Explorar campañas" };
export const dynamic = "force-dynamic";

const MIN_CPM_OPTIONS = [0, 100, 200, 300, 500];

const filtersSchema = z.object({
  estado: z.enum(["activas", "finalizadas"]).catch("activas"),
  vertical: z.enum(VERTICALS).optional().catch(undefined),
  cpm: z.coerce
    .number()
    .int()
    .refine((v) => MIN_CPM_OPTIONS.includes(v))
    .optional()
    .catch(undefined),
});

export default async function ExplorarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("CLIPPER");
  const raw = await searchParams;
  const filters = filtersSchema.parse({
    estado: raw.estado,
    vertical: typeof raw.vertical === "string" && raw.vertical ? raw.vertical : undefined,
    cpm: typeof raw.cpm === "string" && raw.cpm ? raw.cpm : undefined,
  });
  const now = new Date();

  const [campaigns, mine, tiktok, applications] = await Promise.all([
    db.campaign.findMany({
      where: {
        ...(filters.estado === "activas"
          ? { status: "ACTIVE", startsAt: { lte: now }, endsAt: { gte: now } }
          : {
              OR: [
                { status: "COMPLETED" },
                { status: { in: ["ACTIVE", "PAUSED"] }, endsAt: { lt: now } },
              ],
            }),
        ...(filters.vertical ? { vertical: filters.vertical } : {}),
      },
      orderBy:
        filters.estado === "activas"
          ? [{ cpmCents: "desc" }, { createdAt: "desc" }]
          : [{ endsAt: "desc" }],
      include: { advertiser: { select: { advertiserProfile: { select: { companyName: true } } } } },
      take: 100,
    }),
    db.submission.groupBy({
      by: ["campaignId"],
      where: { clipperId: user.id },
      _count: { _all: true },
    }),
    db.socialAccount.count({ where: { clipperId: user.id, platform: "TIKTOK", status: "ACTIVE" } }),
    db.campaignApplication.findMany({
      where: { clipperId: user.id },
      select: { campaignId: true, status: true },
    }),
  ]);
  const escrows = await getBalancesByOwners(
    "CAMPAIGN_ESCROW",
    campaigns.map((c) => c.id),
  );
  const appByCampaign = new Map(applications.map((a) => [a.campaignId, a.status]));
  const APP_LABEL = {
    PENDING: "Postulación en revisión",
    APPROVED: "Admitido",
    REJECTED: "No admitido",
  };
  const sentByCampaign = new Map(mine.map((m) => [m.campaignId, m._count._all]));
  const visible = campaigns
    .map((c) => ({ ...c, clipperCpm: applyBps(c.cpmCents, c.clipperShareBps) }))
    .filter((c) => !filters.cpm || c.clipperCpm >= filters.cpm);

  return (
    <>
      <PageHeader
        title="Explorar campañas"
        description="Ganas lo indicado por cada mil vistas verificadas, hasta el tope por clip."
      />
      {tiktok === 0 && (
        <div className="border-brand bg-brand/10 mb-6 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            <p className="font-semibold">Conecta tu TikTok para participar</p>
            <p className="text-muted-foreground">
              Es un clic con el login oficial de TikTok: así verificamos que la cuenta es tuya y
              contamos tus vistas reales. Puedes explorar las campañas mientras tanto.
            </p>
          </div>
          <Button asChild className="shrink-0">
            <Link href="/clipero#tiktok">Conectar TikTok</Link>
          </Button>
        </div>
      )}
      <PillTabs
        label="Estado de las campañas"
        active={filters.estado}
        className="mb-5"
        tabs={[
          { key: "activas", label: "Activas", href: "/clipero/campanas" },
          {
            key: "finalizadas",
            label: "Finalizadas",
            href: "/clipero/campanas?estado=finalizadas",
          },
        ]}
      />
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        {filters.estado === "finalizadas" && (
          <input type="hidden" name="estado" value="finalizadas" />
        )}
        <div className="space-y-1">
          <label htmlFor="vertical" className="text-sm font-medium">
            Tipo de anunciante
          </label>
          <select
            id="vertical"
            name="vertical"
            defaultValue={filters.vertical ?? ""}
            className={selectClass}
          >
            <option value="">Todos</option>
            {VERTICALS.map((v) => (
              <option key={v} value={v}>
                {VERTICAL_LABELS[v]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="cpm" className="text-sm font-medium">
            Pago mínimo por mil vistas
          </label>
          <select
            id="cpm"
            name="cpm"
            defaultValue={String(filters.cpm ?? 0)}
            className={selectClass}
          >
            {MIN_CPM_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {v === 0 ? "Cualquiera" : `${formatUSD(v)} o más`}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="outline" className="h-10">
          Filtrar
        </Button>
      </form>

      {visible.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={
            filters.estado === "activas"
              ? "No hay campañas con esos filtros"
              : "Todavía no hay campañas finalizadas"
          }
          description={
            filters.estado === "activas"
              ? "Prueba con otros filtros o vuelve pronto: las campañas nuevas aparecen aquí apenas se fondean."
              : "Aquí verás las campañas que ya cerraron y cuánto presupuesto usaron."
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((c) => {
            const sent = sentByCampaign.get(c.id) ?? 0;
            const app = appByCampaign.get(c.id);
            const hidden = c.confidential && app !== "APPROVED";
            const view = hidden ? publicCampaignView(c) : { title: c.title, summary: c.objective };
            const brand = hidden
              ? CONFIDENTIAL_ADVERTISER_LABEL
              : (c.advertiser.advertiserProfile?.companyName ?? "Anunciante");
            const remaining =
              c.budgetCents > 0 ? Math.min(1, (escrows.get(c.id) ?? 0) / c.budgetCents) : 0;
            const finished = filters.estado === "finalizadas";
            const status =
              sent > 0
                ? { text: sent === 1 ? "1 clip enviado" : `${sent} clips enviados`, on: true }
                : c.confidential
                  ? { text: app ? APP_LABEL[app] : "Requiere postulación", on: app === "APPROVED" }
                  : { text: finished ? "No participaste" : "Aún no participas", on: false };
            return (
              <li key={c.id}>
                <Link
                  href={`/clipero/campanas/${c.id}`}
                  className={cn(
                    "group border-border bg-card hover:border-brand/50 focus-visible:ring-ring/50 flex h-full flex-col rounded-3xl border p-5 transition-colors outline-none focus-visible:ring-3",
                    finished && "opacity-80",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className="bg-muted grid size-12 shrink-0 place-items-center rounded-2xl font-mono text-sm font-bold"
                    >
                      {hidden ? <Lock className="size-5" /> : brand.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="text-right">
                      <p className="font-heading text-brand text-xl font-bold tabular-nums">
                        {formatUSD(c.clipperCpm)}
                      </p>
                      <p className="text-muted-foreground text-xs">por mil vistas</p>
                    </div>
                  </div>
                  <p className="text-muted-foreground mt-3 flex items-center gap-1 truncate text-xs">
                    {c.confidential && <Lock className="size-3" aria-label="Confidencial" />}
                    {brand}
                  </p>
                  <p className="font-heading mt-0.5 line-clamp-2 text-lg leading-snug font-semibold">
                    {view.title}
                  </p>
                  <p className="text-muted-foreground mt-2 line-clamp-2 text-sm">{view.summary}</p>
                  <Meter
                    className="mt-4"
                    label="Presupuesto restante"
                    value={remaining}
                    tone={remaining < 0.15 ? "warning" : "brand"}
                  />
                  <span
                    className={cn(
                      "mt-4 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors",
                      finished
                        ? "bg-muted text-foreground"
                        : "bg-brand text-brand-foreground group-hover:brightness-110",
                    )}
                  >
                    {finished ? "Ver resultados" : "Ver campaña"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                  <dl className="border-border mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-xs">
                    <div className="min-w-0">
                      <dt className="text-muted-foreground font-mono text-[10px] tracking-[0.12em] uppercase">
                        Tipo
                      </dt>
                      <dd className="mt-1 truncate">{VERTICAL_LABELS[c.vertical]}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground font-mono text-[10px] tracking-[0.12em] uppercase">
                        Red
                      </dt>
                      <dd className="mt-1 flex items-center gap-1">
                        <TikTokIcon className="size-3.5" /> TikTok
                      </dd>
                    </div>
                    <div className="min-w-0 text-right">
                      <dt className="text-muted-foreground font-mono text-[10px] tracking-[0.12em] uppercase">
                        {finished ? "Cerró" : "Cierra"}
                      </dt>
                      <dd className="mt-1 truncate">{formatDate(c.endsAt)}</dd>
                    </div>
                  </dl>
                  <p className="text-muted-foreground mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    <span className={cn(status.on && "text-brand font-medium")}>{status.text}</span>
                    <span>
                      Tope {formatUSD(applyBps(c.perClipCapCents, c.clipperShareBps))} por clip
                    </span>
                    {c.minFollowers > 0 && (
                      <span>Mín. {formatNumber(c.minFollowers)} seguidores</span>
                    )}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
