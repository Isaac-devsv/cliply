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
import { Lock } from "lucide-react";

export const metadata: Metadata = { title: "Explorar campañas" };
export const dynamic = "force-dynamic";

const MIN_CPM_OPTIONS = [0, 100, 200, 300, 500];

const filtersSchema = z.object({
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
    vertical: typeof raw.vertical === "string" && raw.vertical ? raw.vertical : undefined,
    cpm: typeof raw.cpm === "string" && raw.cpm ? raw.cpm : undefined,
  });
  const now = new Date();

  const [campaigns, mine, tiktok, applications] = await Promise.all([
    db.campaign.findMany({
      where: {
        status: "ACTIVE",
        startsAt: { lte: now },
        endsAt: { gte: now },
        ...(filters.vertical ? { vertical: filters.vertical } : {}),
      },
      orderBy: [{ cpmCents: "desc" }, { createdAt: "desc" }],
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
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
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
          title="No hay campañas con esos filtros"
          description="Prueba con otros filtros o vuelve pronto: las campañas nuevas aparecen aquí apenas se fondean."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((c) => {
            const sent = sentByCampaign.get(c.id) ?? 0;
            const app = appByCampaign.get(c.id);
            const hidden = c.confidential && app !== "APPROVED";
            const view = hidden ? publicCampaignView(c) : { title: c.title, summary: c.objective };
            return (
              <li key={c.id}>
                <Link
                  href={`/clipero/campanas/${c.id}`}
                  className="border-border bg-card hover:border-foreground/30 focus-visible:ring-ring/50 flex h-full flex-col gap-3 rounded-2xl border p-4 transition-colors outline-none focus-visible:ring-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                        {c.confidential && <Lock className="size-3" aria-label="Confidencial" />}
                        {hidden
                          ? CONFIDENTIAL_ADVERTISER_LABEL
                          : `${c.advertiser.advertiserProfile?.companyName ?? "Anunciante"} · ${VERTICAL_LABELS[c.vertical]}`}
                      </p>
                      <p className="font-semibold">{view.title}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-heading text-lg font-semibold tabular-nums">
                        {formatUSD(c.clipperCpm)}
                      </p>
                      <p className="text-muted-foreground text-xs">por mil vistas</p>
                    </div>
                  </div>
                  <p className="text-muted-foreground line-clamp-2 text-sm">{view.summary}</p>
                  <p className="text-muted-foreground mt-auto flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    <span>
                      Tope {formatUSD(applyBps(c.perClipCapCents, c.clipperShareBps))} por clip
                    </span>
                    {c.minFollowers > 0 && (
                      <span>Mín. {formatNumber(c.minFollowers)} seguidores</span>
                    )}
                    <span>Cierra {formatDate(c.endsAt)}</span>
                    {c.confidential && (
                      <span className="text-foreground font-medium">
                        {app ? APP_LABEL[app] : "Requiere postulación"}
                      </span>
                    )}
                    {sent > 0 && (
                      <span className="text-foreground font-medium">
                        {sent === 1 ? "1 clip enviado" : `${sent} clips enviados`}
                      </span>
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
