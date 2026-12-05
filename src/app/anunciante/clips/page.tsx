import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard, ExternalLink } from "lucide-react";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { StartChatButton } from "@/components/messages/start-chat-button";
import { PageHeader } from "@/components/page-header";
import { SubmissionStatusBadge } from "@/components/submissions/status-badge";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber, formatUSD } from "@/lib/money";
import { safeVideoHref } from "@/lib/tiktok/url";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Clips" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "aprobados", label: "Aprobados", statuses: ["APPROVED"] },
  {
    value: "revision",
    label: "En revisión",
    statuses: ["PENDING_AI", "PENDING_REVIEW", "FLAGGED"],
  },
  { value: "rechazados", label: "Rechazados", statuses: ["REJECTED"] },
] as const;

/** Todos los clips de las campañas del anunciante, con vistas y gasto calculados. */
export default async function ClipsAnunciantePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("ADVERTISER");
  const raw = await searchParams;
  const tab = z.enum(["aprobados", "revision", "rechazados"]).catch("aprobados").parse(raw.estado);
  const statuses = TABS.find((t) => t.value === tab)!.statuses;

  const clips = await db.submission.findMany({
    where: { campaign: { advertiserId: user.id }, status: { in: [...statuses] } },
    orderBy: { submittedAt: "desc" },
    take: 200,
    select: {
      id: true,
      status: true,
      videoUrl: true,
      externalVideoId: true,
      submittedAt: true,
      clipperId: true,
      campaign: { select: { id: true, title: true } },
      socialAccount: { select: { username: true } },
      snapshots: { orderBy: { capturedAt: "desc" }, take: 1, select: { viewCount: true } },
      earnings: { where: { status: { not: "VOIDED" } }, select: { grossCents: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Clips"
        description="Los clips publicados para tus campañas. Solo pagas las vistas verificadas de los aprobados."
      />
      <nav aria-label="Estado" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/anunciante/clips?estado=${t.value}`}
            aria-current={tab === t.value ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              tab === t.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-foreground/40",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {clips.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="Todavía no hay clips aquí"
          description="Cuando los cliperos envíen clips a tus campañas activas, los verás en esta lista."
        />
      ) : (
        <div className="border-border bg-card overflow-x-auto rounded-2xl border">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground border-border border-b text-left text-xs">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Clip
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Campaña
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Estado
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Vistas
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Gastado
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {clips.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <a
                      href={safeVideoHref(c.videoUrl)}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
                    >
                      @{c.socialAccount.username}
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                    <p className="text-muted-foreground text-xs">{formatDate(c.submittedAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/anunciante/campanas/${c.campaign.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {c.campaign.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <SubmissionStatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(c.snapshots[0]?.viewCount ?? 0)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatUSD(c.earnings.reduce((s, e) => s + e.grossCents, 0))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <StartChatButton
                      side="ADVERTISER"
                      campaignId={c.campaign.id}
                      clipperId={c.clipperId}
                      variant="ghost"
                    />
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
