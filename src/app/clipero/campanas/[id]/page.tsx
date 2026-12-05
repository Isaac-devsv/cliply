import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, ExternalLink, Info, Lock } from "lucide-react";
import { ApplyForm } from "@/components/campaigns/apply-form";
import { CONFIDENTIAL_ADVERTISER_LABEL, publicCampaignView } from "@/lib/campaigns/confidential";
import { BriefCard } from "@/components/campaigns/brief-card";
import { CampaignSteps } from "@/components/campaigns/campaign-steps";
import { TopClips } from "@/components/campaigns/top-clips";
import { getTopClips } from "@/server/campaigns/top-clips";
import { StartChatButton } from "@/components/messages/start-chat-button";
import { SubmissionStatusBadge } from "@/components/submissions/status-badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { briefSchema } from "@/lib/campaigns/schema";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { applyBps, formatNumber, formatUSD } from "@/lib/money";
import { getTikTokClient } from "@/lib/tiktok";
import { VERTICAL_LABELS } from "@/lib/validation/auth";
import { safeVideoHref } from "@/lib/tiktok/url";
import { SubmitClipForm } from "./submit-form";

export const metadata: Metadata = { title: "Campaña" };
export const dynamic = "force-dynamic";

export default async function CampanaClipperPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("CLIPPER");
  const { id } = await params;
  const now = new Date();
  const campaign = await db.campaign.findFirst({
    // Solo campañas que alguna vez estuvieron abiertas; borradores y pendientes no son públicos.
    where: { id, status: { in: ["ACTIVE", "PAUSED", "COMPLETED"] } },
    include: {
      advertiser: { select: { advertiserProfile: { select: { companyName: true } } } },
      channel: { select: { slug: true, archivedAt: true } },
    },
  });
  if (!campaign) notFound();

  const application = campaign.confidential
    ? await db.campaignApplication.findUnique({
        where: { campaignId_clipperId: { campaignId: campaign.id, clipperId: user.id } },
      })
    : null;
  const admitted = !campaign.confidential || application?.status === "APPROVED";
  if (!admitted) {
    const view = publicCampaignView(campaign);
    const cpm = applyBps(campaign.cpmCents, campaign.clipperShareBps);
    const cap = applyBps(campaign.perClipCapCents, campaign.clipperShareBps);
    const isOpen =
      campaign.status === "ACTIVE" && campaign.startsAt <= now && campaign.endsAt >= now;
    return (
      <div className="space-y-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/clipero/campanas">
            <ArrowLeft /> Campañas
          </Link>
        </Button>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <Lock className="size-3.5" aria-hidden="true" /> Confidencial ·{" "}
              {CONFIDENTIAL_ADVERTISER_LABEL}
            </p>
            <h1 className="text-2xl font-bold sm:text-3xl">{view.title}</h1>
          </div>
          <div className="border-border bg-card shrink-0 rounded-2xl border p-4 sm:text-right">
            <p className="font-heading text-2xl font-semibold tabular-nums">{formatUSD(cpm)}</p>
            <p className="text-muted-foreground text-xs">
              por mil vistas · tope {formatUSD(cap)} por clip
            </p>
          </div>
        </div>
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="pub-title"
        >
          <h2 id="pub-title" className="mb-2 text-lg font-semibold">
            De qué se trata
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-line">{view.summary}</p>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground text-xs">Seguidores mínimos</dt>
              <dd>{formatNumber(campaign.minFollowers)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Vigencia</dt>
              <dd>
                {formatDate(campaign.startsAt)} – {formatDate(campaign.endsAt)}
              </dd>
            </div>
          </dl>
        </section>
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="apply-title"
        >
          <h2 id="apply-title" className="mb-1 text-lg font-semibold">
            Postúlate para ver el brief completo
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Es una campaña confidencial: el anunciante revisa tu perfil (tu @ de TikTok, tus temas y
            tus clips en Cliply) y decide si te admite. Al ser admitido verás la marca, el material
            y podrás enviar clips. No compartas los detalles fuera de Cliply.
          </p>
          {application?.status === "REJECTED" ? (
            <p className="bg-muted/60 flex items-start gap-2 rounded-xl p-3 text-sm">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              El anunciante no te admitió en esta campaña. ¡Hay más campañas esperándote!
            </p>
          ) : !isOpen ? (
            <p className="bg-muted/60 rounded-xl p-3 text-sm">
              Esta campaña ya no recibe postulaciones.
            </p>
          ) : (
            <>
              {application?.status === "PENDING" && (
                <p className="border-warning/50 bg-warning/10 mb-4 flex items-start gap-2 rounded-xl border p-3 text-sm">
                  <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Te postulaste el {formatDate(application.createdAt)}. El anunciante está revisando
                  tu perfil.
                </p>
              )}
              {application?.status === "PENDING" && (
                <div className="mb-4">
                  <StartChatButton
                    side="CLIPPER"
                    campaignId={campaign.id}
                    label="Escribir al anunciante"
                  />
                </div>
              )}
              <ApplyForm
                campaignId={campaign.id}
                defaultMessage={application ? (application.message ?? "") : undefined}
              />
            </>
          )}
        </section>
      </div>
    );
  }

  const [account, submissions, topClips] = await Promise.all([
    db.socialAccount.findFirst({
      where: { clipperId: user.id, platform: "TIKTOK", status: "ACTIVE" },
      orderBy: { connectedAt: "desc" },
    }),
    db.submission.findMany({
      where: { campaignId: campaign.id, clipperId: user.id },
      orderBy: { submittedAt: "desc" },
    }),
    getTopClips(campaign.id),
  ]);

  const open = campaign.status === "ACTIVE" && campaign.startsAt <= now && campaign.endsAt >= now;
  const enoughFollowers = account ? account.followerCount >= campaign.minFollowers : false;
  const brief = briefSchema.safeParse(campaign.aiBrief);
  const clipperCpm = applyBps(campaign.cpmCents, campaign.clipperShareBps);
  const clipperCap = applyBps(campaign.perClipCapCents, campaign.clipperShareBps);
  const mockUsername = getTikTokClient().mode === "mock" && account ? account.username : null;

  let blocker: React.ReactNode = null;
  if (!open) blocker = "Esta campaña no está recibiendo clips en este momento.";
  else if (!account)
    blocker = (
      <>
        Conecta tu cuenta de TikTok en tu{" "}
        <Link href="/clipero" className="underline underline-offset-4">
          panel
        </Link>{" "}
        para enviar clips.
      </>
    );
  else if (!enoughFollowers)
    blocker = `Esta campaña pide al menos ${formatNumber(campaign.minFollowers)} seguidores y tu cuenta tiene ${formatNumber(account.followerCount)}.`;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/clipero/campanas">
          <ArrowLeft /> Campañas
        </Link>
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="text-muted-foreground text-sm">
            {campaign.advertiser.advertiserProfile?.companyName ?? "Anunciante"} ·{" "}
            {VERTICAL_LABELS[campaign.vertical]}
            {campaign.confidential && (
              <span className="text-foreground ml-2 inline-flex items-center gap-1 font-medium">
                <Lock className="size-3.5" aria-hidden="true" /> Confidencial · admitido
              </span>
            )}
          </p>
          <h1 className="text-2xl font-bold sm:text-3xl">{campaign.title}</h1>
          <p className="text-muted-foreground">{campaign.objective}</p>
          <div className="pt-2">
            <StartChatButton
              side="CLIPPER"
              campaignId={campaign.id}
              label="Escribir al anunciante"
            />
          </div>
        </div>
        <div className="border-border bg-card shrink-0 rounded-2xl border p-4 sm:text-right">
          <p className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(clipperCpm)}
          </p>
          <p className="text-muted-foreground text-xs">
            por mil vistas · tope {formatUSD(clipperCap)} por clip
          </p>
        </div>
      </div>

      {open && (
        <CampaignSteps
          campaignId={campaign.id}
          tiktokConnected={!!account}
          hasSubmission={submissions.length > 0}
          hasApproved={submissions.some((s) => s.status === "APPROVED")}
        />
      )}

      <section
        id="brief"
        className="border-border bg-card scroll-mt-20 rounded-2xl border p-5"
        aria-labelledby="desc-title"
      >
        <h2 id="desc-title" className="mb-2 text-lg font-semibold">
          De qué se trata
        </h2>
        <p className="text-sm leading-relaxed whitespace-pre-line">{campaign.description}</p>
        {campaign.rules && (
          <>
            <h3 className="mt-4 mb-1 font-medium">Reglas del anunciante</h3>
            <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
              {campaign.rules}
            </p>
          </>
        )}
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground text-xs">Hashtags obligatorios</dt>
            <dd>{campaign.hashtags.length ? campaign.hashtags.join(" ") : "Ninguno"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Seguidores mínimos</dt>
            <dd>{formatNumber(campaign.minFollowers)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Vigencia</dt>
            <dd>
              {formatDate(campaign.startsAt)} – {formatDate(campaign.endsAt)}
            </dd>
          </div>
        </dl>
        <h3 className="mt-4 mb-1 font-medium">Material fuente</h3>
        <ul className="space-y-1 text-sm">
          {campaign.sourceAssets.map((a) => (
            <li key={a}>
              <a
                href={a}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 break-all underline underline-offset-4"
              >
                {a} <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {brief.success && <BriefCard brief={brief.data} />}

      <TopClips
        clips={topClips}
        emptyText="Todavía no hay clips aprobados con vistas. ¡El primer lugar puede ser tuyo!"
      />

      {campaign.channel && (
        <Link
          href={`/clipero/comunidad/${campaign.channel.slug}`}
          className="border-border bg-card hover:border-primary/50 flex items-center gap-3 rounded-2xl border p-4 transition-colors"
        >
          <span
            className="bg-primary/15 text-primary grid size-10 shrink-0 place-items-center rounded-xl text-lg"
            aria-hidden
          >
            💬
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Chat de la campaña</span>
            <span className="text-muted-foreground block text-sm">
              {campaign.channel.archivedAt
                ? "Archivado: puedes leer lo que se habló."
                : "Resuelve dudas con el anunciante y otros cliperos."}
            </span>
          </span>
          <span className="text-primary text-sm font-medium">Abrir →</span>
        </Link>
      )}

      <section
        id="enviar"
        className="border-border bg-card scroll-mt-20 rounded-2xl border p-5"
        aria-labelledby="submit-title"
      >
        <h2 id="submit-title" className="mb-1 text-lg font-semibold">
          Enviar un clip
        </h2>
        <p className="text-muted-foreground mb-4 text-sm">
          Revisamos cada clip antes de que empiece a contar vistas. Solo pagamos vistas verificadas
          con la API oficial de TikTok.
        </p>
        {blocker ? (
          <p className="bg-muted/60 flex items-start gap-2 rounded-xl p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{blocker}</span>
          </p>
        ) : (
          <SubmitClipForm
            campaignId={campaign.id}
            mockUsername={mockUsername}
            hashtags={campaign.hashtags}
          />
        )}
      </section>

      {submissions.length > 0 && (
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="mine-title"
        >
          <h2 id="mine-title" className="mb-3 text-lg font-semibold">
            Tus clips en esta campaña
          </h2>
          <ul className="divide-border divide-y text-sm">
            {submissions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <a
                  href={safeVideoHref(s.videoUrl)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="min-w-0 truncate underline underline-offset-4"
                >
                  Video {s.externalVideoId?.slice(-6)}
                </a>
                <span className="text-muted-foreground text-xs">
                  {formatDateTime(s.submittedAt)}
                </span>
                <SubmissionStatusBadge status={s.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
