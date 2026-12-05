import type { Metadata } from "next";
import { ExternalLink, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { SubmissionStatusBadge } from "@/components/submissions/status-badge";
import { moderationReviewSchema } from "@/lib/ai/moderation";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { safeVideoHref } from "@/lib/tiktok/url";
import { SubmissionReview } from "./submission-review";

export const metadata: Metadata = { title: "Revisión de clips" };
export const dynamic = "force-dynamic";

const RECOMMENDATION = {
  APPROVE: { label: "aprobar", className: "text-success" },
  REVIEW: { label: "revisar con cuidado", className: "text-foreground" },
  REJECT: { label: "rechazar", className: "text-destructive" },
} as const;

export default async function RevisionPage() {
  await requireRole("ADMIN");
  const [queue, recent] = await Promise.all([
    db.submission.findMany({
      where: { status: { in: ["FLAGGED", "PENDING_REVIEW", "PENDING_AI"] } },
      // Primero los marcados como políticos, luego por antigüedad.
      orderBy: [{ status: "asc" }, { submittedAt: "asc" }],
      include: {
        campaign: { select: { title: true, hashtags: true, status: true, politicalContent: true } },
        clipper: { select: { name: true, email: true } },
        socialAccount: { select: { username: true, followerCount: true, isMock: true } },
      },
      take: 50,
    }),
    db.submission.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] } },
      orderBy: { reviewedAt: "desc" },
      take: 15,
      include: {
        campaign: { select: { title: true } },
        reviewer: { select: { email: true } },
      },
    }),
  ]);
  const order = { FLAGGED: 0, PENDING_REVIEW: 1, PENDING_AI: 2 } as Record<string, number>;
  queue.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));

  return (
    <>
      <PageHeader
        title="Revisión de clips"
        description="Mira cada video en TikTok antes de decidir. La IA solo recomienda: ningún clip cuenta vistas sin tu aprobación."
      />

      <h2 className="mb-3 text-lg font-semibold">Por revisar ({queue.length})</h2>
      {queue.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No hay clips pendientes"
          description="Cuando un clipero envíe un clip aparecerá aquí con el análisis de la IA."
        />
      ) : (
        <ul className="space-y-4">
          {queue.map((s) => {
            const review = moderationReviewSchema.safeParse(s.aiReview);
            const r = review.success ? review.data : null;
            return (
              <li key={s.id} className="border-border bg-card rounded-2xl border p-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_minmax(0,22rem)]">
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubmissionStatusBadge status={s.status} admin />
                      <span className="text-muted-foreground text-xs">
                        Enviado {formatDateTime(s.submittedAt)}
                      </span>
                    </div>
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground text-xs">Campaña</dt>
                        <dd className="font-medium">{s.campaign.title}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground text-xs">Clipero</dt>
                        <dd>
                          @{s.socialAccount.username}
                          {s.socialAccount.isMock && " (simulada)"} ·{" "}
                          {formatNumber(s.socialAccount.followerCount)} seguidores
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-muted-foreground text-xs">Descripción del video</dt>
                        <dd className="break-words">{s.caption || "(sin descripción)"}</dd>
                      </div>
                    </dl>
                    <a
                      href={safeVideoHref(s.videoUrl)}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
                    >
                      Ver el video en TikTok{" "}
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>

                    {s.status === "PENDING_AI" ? (
                      <p className="text-muted-foreground text-sm">Analizando con IA…</p>
                    ) : r ? (
                      <div className="bg-muted/60 space-y-2 rounded-xl p-4 text-sm">
                        <p className="flex items-center gap-2 font-medium">
                          <Sparkles className="size-4" aria-hidden="true" />
                          <span className={RECOMMENDATION[r.recommendation].className}>
                            {r.source === "ai"
                              ? "La IA sugiere"
                              : "Las reglas automáticas sugieren"}{" "}
                            {RECOMMENDATION[r.recommendation].label}
                          </span>
                          <span className="text-muted-foreground text-xs font-normal">
                            · {r.source === "ai" ? `IA (${r.model ?? "modelo"})` : "solo reglas"}
                          </span>
                        </p>
                        <p>{r.summary}</p>
                        {r.political && (
                          <p className="text-destructive flex items-start gap-1.5">
                            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            Posible contenido político
                            {r.politicalKeywords.length > 0 &&
                              ` (${r.politicalKeywords.join(", ")})`}
                            . Cliply no paga por contenido político.
                          </p>
                        )}
                        {r.issues.length > 0 && (
                          <ul className="text-muted-foreground list-disc space-y-0.5 pl-5">
                            {r.issues.map((i) => (
                              <li key={i}>{i}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>
                  <SubmissionReview
                    politicalCampaign={s.campaign.politicalContent}
                    submissionId={s.id}
                    flagged={s.status === "FLAGGED"}
                    canReanalyze={s.status === "PENDING_AI" || r?.source === "rules"}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {recent.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-semibold">Revisados recientemente</h2>
          <ul className="border-border bg-card divide-border divide-y rounded-2xl border text-sm">
            {recent.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span className="min-w-0 truncate">{s.campaign.title}</span>
                <span className="text-muted-foreground text-xs">
                  {s.reviewedAt ? formatDateTime(s.reviewedAt) : ""} · {s.reviewer?.email ?? ""}
                </span>
                <SubmissionStatusBadge status={s.status} admin />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
