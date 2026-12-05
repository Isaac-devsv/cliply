import type { Metadata } from "next";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { FRAUD_THRESHOLD } from "@/lib/earnings/fraud";
import { formatNumber, formatUSD } from "@/lib/money";
import { safeVideoHref } from "@/lib/tiktok/url";
import { FlagReview } from "./flag-review";

export const metadata: Metadata = { title: "Fraude" };
export const dynamic = "force-dynamic";

export default async function FraudePage() {
  await requireRole("ADMIN");
  const [open, resolved] = await Promise.all([
    db.fraudFlag.findMany({
      where: { resolved: false },
      orderBy: [{ severity: "desc" }, { createdAt: "asc" }],
      include: {
        earning: true,
        submission: {
          include: {
            campaign: { select: { title: true } },
            socialAccount: { select: { username: true, followerCount: true, connectedAt: true } },
            snapshots: { orderBy: { capturedAt: "desc" }, take: 6 },
            earnings: { where: { status: "HOLDING" }, select: { grossCents: true } },
          },
        },
      },
    }),
    db.fraudFlag.findMany({
      where: { resolved: true },
      orderBy: { resolvedAt: "desc" },
      take: 15,
      include: {
        resolvedBy: { select: { email: true } },
        submission: { select: { campaign: { select: { title: true } } } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Fraude"
        description={`Ganancias con puntaje antifraude ≥ ${FRAUD_THRESHOLD}. Quedan retenidas hasta que decidas: liberar las paga al clipero; anular devuelve el dinero a la campaña.`}
      />
      <h2 className="mb-3 text-lg font-semibold">Alertas abiertas ({open.length})</h2>
      {open.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Sin alertas abiertas"
          description="Las ganancias sospechosas aparecerán aquí."
        />
      ) : (
        <ul className="space-y-4">
          {open.map((f) => {
            const s = f.submission;
            const holding = s.earnings.reduce((a, e) => a + e.grossCents, 0);
            return (
              <li key={f.id} className="border-border bg-card rounded-2xl border p-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_minmax(0,22rem)]">
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          f.severity === "HIGH"
                            ? "bg-destructive/10 text-destructive rounded-full px-2.5 py-0.5 text-xs font-medium"
                            : "bg-warning/20 rounded-full px-2.5 py-0.5 text-xs font-medium"
                        }
                      >
                        Puntaje {f.score ?? "—"}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {formatDateTime(f.createdAt)}
                      </span>
                    </div>
                    <p className="font-medium">{s.campaign.title}</p>
                    <ul className="list-disc space-y-0.5 pl-5 text-sm">
                      {f.reason.split(" · ").map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    <dl className="grid gap-2 text-sm sm:grid-cols-3">
                      <div>
                        <dt className="text-muted-foreground text-xs">Cuenta</dt>
                        <dd>
                          @{s.socialAccount.username} ·{" "}
                          {formatNumber(s.socialAccount.followerCount)} seg.
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground text-xs">Conectada</dt>
                        <dd>{formatDate(s.socialAccount.connectedAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground text-xs">Retenido en este clip</dt>
                        <dd className="font-medium tabular-nums">{formatUSD(holding)}</dd>
                      </div>
                    </dl>
                    {s.snapshots.length > 0 && (
                      <p className="text-muted-foreground text-xs">
                        Snapshots recientes:{" "}
                        {s.snapshots
                          .map(
                            (sn) =>
                              `${formatNumber(sn.viewCount)} vistas / ${formatNumber(sn.likeCount)} likes`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                    <a
                      href={safeVideoHref(s.videoUrl)}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
                    >
                      Ver el video en TikTok{" "}
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                  <FlagReview flagId={f.id} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {resolved.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-semibold">Resueltas recientemente</h2>
          <ul className="border-border bg-card divide-border divide-y rounded-2xl border text-sm">
            {resolved.map((f) => (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span className="min-w-0 truncate">{f.submission.campaign.title}</span>
                <span className="text-muted-foreground text-xs">
                  {f.resolution} · {f.resolvedBy?.email ?? ""}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
