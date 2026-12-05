import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Clock, ExternalLink, Pencil, Wallet, XCircle } from "lucide-react";
import { BriefCard } from "@/components/campaigns/brief-card";
import { SummaryButton } from "@/components/campaigns/summary-button";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { CampaignActionButton } from "@/components/campaigns/campaign-actions";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { briefSchema } from "@/lib/campaigns/schema";
import { DEPOSIT_STATUS_LABELS, isEditable } from "@/lib/campaigns/status";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber, formatUSD } from "@/lib/money";
import { VERTICAL_LABELS } from "@/lib/validation/auth";
import { getCampaignResults } from "@/server/campaigns/results";
import { getFundingStatus } from "@/server/campaigns/service";
import { readSummary } from "@/server/campaigns/summary";
import { safeVideoHref } from "@/lib/tiktok/url";
import { getDailyViews } from "@/server/stats/service";
import { listApplicationsForAdvertiser } from "@/server/campaigns/applications";
import { ApplicationList } from "@/components/campaigns/application-list";
import { Lock } from "lucide-react";
import { TopClips } from "@/components/campaigns/top-clips";
import { getTopClips } from "@/server/campaigns/top-clips";
import { CampaignChatCard } from "@/components/community/campaign-chat-card";

export const metadata: Metadata = { title: "Campaña" };
export const dynamic = "force-dynamic";

export default async function CampanaDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fondeo?: string }>;
}) {
  const user = await requireRole("ADVERTISER");
  const { id } = await params;
  const { fondeo } = await searchParams;
  const campaign = await db.campaign.findFirst({
    where: { id, advertiserId: user.id },
    include: {
      deposits: { orderBy: { createdAt: "desc" } },
      channel: { select: { slug: true, archivedAt: true } },
    },
  });
  if (!campaign) notFound();

  const [funding, results, daily, applications, topClips] = await Promise.all([
    getFundingStatus(campaign),
    getCampaignResults(campaign.id),
    getDailyViews({ campaignId: campaign.id }, 14),
    campaign.confidential
      ? listApplicationsForAdvertiser(user.id, { campaignId: campaign.id })
      : Promise.resolve([]),
    getTopClips(campaign.id),
  ]);
  const pendingApps = applications.filter((a) => a.status === "PENDING").length;
  const summary = readSummary(campaign.aiSummary);
  const hasResults = ["ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"].includes(campaign.status);
  const editable = isEditable(campaign.status, Boolean(funding.pendingDeposit));
  const brief = briefSchema.safeParse(campaign.aiBrief);
  const lastRejected = campaign.deposits.find((d) => d.status === "FAILED");
  const canFund =
    campaign.status === "PENDING_FUNDING" && !funding.pendingDeposit && funding.remainingCents > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <CampaignStatusBadge status={campaign.status} />
            {campaign.confidential && (
              <span className="border-border inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium">
                <Lock className="size-3" aria-hidden="true" /> Confidencial
              </span>
            )}
            {campaign.politicalContent && (
              <span className="border-warning/60 bg-warning/15 rounded-md border px-2 py-0.5 text-xs font-medium">
                Política · revisión reforzada
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">{campaign.title}</h1>
          <p className="text-muted-foreground">{campaign.objective}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canFund && (
            <Button asChild className="h-10">
              <Link href={`/anunciante/campanas/${campaign.id}/fondear`}>
                <Wallet /> Fondear
              </Link>
            </Button>
          )}
          {editable && (
            <Button asChild variant="outline" className="h-10">
              <Link href={`/anunciante/campanas/${campaign.id}/editar`}>
                <Pencil /> Editar
              </Link>
            </Button>
          )}
          {campaign.status === "ACTIVE" && (
            <CampaignActionButton kind="pause" campaignId={campaign.id} />
          )}
          {campaign.status === "PAUSED" && (
            <CampaignActionButton kind="resume" campaignId={campaign.id} />
          )}
          {(campaign.status === "ACTIVE" || campaign.status === "PAUSED") && (
            <CampaignActionButton kind="cancelActive" campaignId={campaign.id} />
          )}
          {campaign.status === "DRAFT" && campaign.deposits.length === 0 && (
            <CampaignActionButton kind="delete" campaignId={campaign.id} />
          )}
          {(campaign.status === "PENDING_FUNDING" ||
            (campaign.status === "DRAFT" && campaign.deposits.length > 0)) &&
            !funding.pendingDeposit && (
              <CampaignActionButton kind="cancel" campaignId={campaign.id} />
            )}
        </div>
      </div>

      {fondeo === "enviado" && funding.pendingDeposit && (
        <div
          role="status"
          className="border-success/40 bg-success/5 rounded-2xl border p-4 text-sm"
        >
          <CircleCheck className="text-success mr-1.5 inline size-4" aria-hidden="true" />
          Recibimos tu comprobante. Te avisaremos cuando confirmemos la transferencia; la campaña se
          activará automáticamente.
        </div>
      )}

      {campaign.status === "DRAFT" && (
        <div className="bg-muted/60 rounded-2xl p-4 text-sm">
          Esta campaña es un borrador. Cuando esté lista, edítala y elige{" "}
          <strong>Continuar al fondeo</strong>.
        </div>
      )}

      {/* Fondeo */}
      <section
        className="border-border bg-card rounded-2xl border p-5"
        aria-labelledby="funding-title"
      >
        <h2 id="funding-title" className="mb-4 text-lg font-semibold">
          Fondeo
        </h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground text-xs">Presupuesto</dt>
            <dd className="font-heading text-xl font-semibold tabular-nums">
              {formatUSD(funding.budgetCents)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Depositado</dt>
            <dd className="font-heading text-xl font-semibold tabular-nums">
              {formatUSD(funding.fundedCents)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Saldo en escrow</dt>
            <dd className="font-heading text-xl font-semibold tabular-nums">
              {formatUSD(funding.escrowCents)}
            </dd>
          </div>
        </dl>
        {funding.pendingDeposit && (
          <p className="mt-4 flex items-center gap-2 text-sm">
            <Clock className="text-warning size-4 shrink-0" aria-hidden="true" />
            Comprobante por {formatUSD(funding.pendingDeposit.amountCents)} en revisión desde{" "}
            {formatDateTime(funding.pendingDeposit.createdAt)}
          </p>
        )}
        {lastRejected && campaign.status === "PENDING_FUNDING" && !funding.pendingDeposit && (
          <p className="text-destructive mt-4 flex items-start gap-2 text-sm">
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Tu último comprobante fue rechazado: {lastRejected.failureReason ?? "sin motivo"}.
              Puedes enviar uno nuevo.
            </span>
          </p>
        )}
        {campaign.deposits.length > 0 && (
          <details className="mt-4 text-sm">
            <summary className="text-muted-foreground cursor-pointer">
              Historial de depósitos
            </summary>
            <ul className="mt-2 space-y-1.5">
              {campaign.deposits.map((d) => (
                <li key={d.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    {formatDateTime(d.createdAt)} · {DEPOSIT_STATUS_LABELS[d.status]}
                  </span>
                  <span className="tabular-nums">{formatUSD(d.amountCents)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {hasResults && (
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="results-title"
        >
          <h2 id="results-title" className="mb-4 text-lg font-semibold">
            Resultados
          </h2>
          <dl className="grid gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground text-xs">Gastado</dt>
              <dd className="font-heading text-xl font-semibold tabular-nums">
                {formatUSD(results.spentCents)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Vistas verificadas pagadas</dt>
              <dd className="font-heading text-xl font-semibold tabular-nums">
                {formatNumber(results.paidViews)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">CPM efectivo</dt>
              <dd className="font-heading text-xl font-semibold tabular-nums">
                {results.effectiveCpmCents === null ? "—" : formatUSD(results.effectiveCpmCents)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Clips aprobados</dt>
              <dd className="font-heading text-xl font-semibold tabular-nums">
                {results.clips.length}
              </dd>
            </div>
          </dl>
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-medium">
              Vistas verificadas por día{" "}
              <span className="text-muted-foreground font-normal">· 14 días</span>
            </h3>
            <DailyBarChart
              data={daily.map((d) => ({ day: d.day, value: d.views }))}
              format={formatNumber}
              label="Vistas verificadas"
              emptyText="Las vistas aparecerán cuando haya clips aprobados con mediciones."
            />
          </div>
          {results.refundedCents > 0 && (
            <p className="text-muted-foreground mt-4 text-sm">
              Reembolsado a tu saldo en Cliply:{" "}
              <strong className="text-foreground">{formatUSD(results.refundedCents)}</strong>
            </p>
          )}
          {results.clips.length === 0 ? (
            <p className="text-muted-foreground mt-4 text-sm">
              Aún no hay clips aprobados. Cuando los cliperos publiquen, verás aquí sus vistas
              verificadas.
            </p>
          ) : (
            <ul className="divide-border mt-4 divide-y text-sm">
              {results.clips.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <a
                    href={safeVideoHref(c.videoUrl)}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="min-w-0 truncate underline underline-offset-4"
                  >
                    @{c.username}
                  </a>
                  <span className="text-muted-foreground tabular-nums">
                    {formatNumber(c.views)} vistas
                  </span>
                  <span className="font-medium tabular-nums">{formatUSD(c.spentCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {hasResults && (
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="summary-title"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="summary-title" className="text-lg font-semibold">
                Resumen de campaña
              </h2>
              <p className="text-muted-foreground text-sm">
                {summary
                  ? `${summary.source === "ai" ? "Redactado con IA" : "Resumen automático"} · ${formatDateTime(summary.generatedAt)}`
                  : "Un análisis en lenguaje simple de cómo va tu campaña y qué mejorar."}
              </p>
            </div>
            <SummaryButton campaignId={campaign.id} hasSummary={Boolean(summary)} />
          </div>
          {summary && (
            <div className="space-y-4 text-sm">
              <p className="text-base font-medium">{summary.headline}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
                    Lo más importante
                  </h3>
                  <ul className="list-disc space-y-1.5 pl-5">
                    {summary.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
                    Recomendaciones
                  </h3>
                  <ul className="list-disc space-y-1.5 pl-5">
                    {summary.recommendations.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {hasResults && (
        <TopClips
          clips={topClips}
          showEarnings={false}
          emptyText="Cuando haya clips aprobados con vistas verificadas, los mejores aparecerán aquí."
        />
      )}

      {campaign.status !== "DRAFT" && campaign.status !== "CANCELLED" && (
        <CampaignChatCard
          campaignId={campaign.id}
          requested={campaign.communityChatRequested}
          channel={campaign.channel}
        />
      )}

      {campaign.confidential && (
        <section
          id="postulaciones"
          className="border-border bg-card scroll-mt-20 rounded-2xl border p-5"
          aria-labelledby="apps-title"
        >
          <h2 id="apps-title" className="text-lg font-semibold">
            Postulaciones{" "}
            {pendingApps > 0 && (
              <span className="bg-warning/20 ml-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums">
                {pendingApps} por revisar
              </span>
            )}
          </h2>
          <p className="text-muted-foreground mb-2 text-sm">
            Los cliperos ven «{campaign.publicTitle}». Solo los que admites ven la marca, el
            material y pueden enviar clips.
          </p>
          {applications.length === 0 ? (
            <p className="text-muted-foreground py-4 text-sm">
              {campaign.status === "ACTIVE"
                ? "Todavía no hay postulaciones. Aparecerán aquí apenas un clipero se postule."
                : "Los cliperos podrán postularse cuando la campaña esté activa."}
            </p>
          ) : (
            <ApplicationList items={applications} />
          )}
        </section>
      )}

      {brief.success && <BriefCard brief={brief.data} />}

      {/* Detalle */}
      <section
        className="border-border bg-card rounded-2xl border p-5"
        aria-labelledby="detail-title"
      >
        <h2 id="detail-title" className="mb-4 text-lg font-semibold">
          Detalles
        </h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted-foreground text-xs">Tipo de anunciante</dt>
            <dd>{VERTICAL_LABELS[campaign.vertical]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">CPM</dt>
            <dd>{formatUSD(campaign.cpmCents)} por mil vistas</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Tope por clip</dt>
            <dd>{formatUSD(campaign.perClipCapCents)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Seguidores mínimos</dt>
            <dd>{formatNumber(campaign.minFollowers)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Fechas</dt>
            <dd>
              {formatDate(campaign.startsAt)} – {formatDate(campaign.endsAt)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Hashtags</dt>
            <dd>{campaign.hashtags.join(" ") || "—"}</dd>
          </div>
        </dl>
        <div className="mt-5 space-y-4 text-sm">
          <div>
            <h3 className="mb-1 font-medium">Descripción</h3>
            <p className="text-muted-foreground whitespace-pre-line">{campaign.description}</p>
          </div>
          {campaign.rules && (
            <div>
              <h3 className="mb-1 font-medium">Reglas</h3>
              <p className="text-muted-foreground whitespace-pre-line">{campaign.rules}</p>
            </div>
          )}
          <div>
            <h3 className="mb-1 font-medium">Material fuente</h3>
            <ul className="space-y-1">
              {campaign.sourceAssets.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-primary inline-flex items-center gap-1 break-all underline-offset-4 hover:underline"
                  >
                    {url}
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="sr-only">(se abre en otra pestaña)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
