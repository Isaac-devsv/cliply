import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { SubmissionStatusBadge } from "@/components/submissions/status-badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { safeVideoHref } from "@/lib/tiktok/url";
import { formatNumber, formatUSD } from "@/lib/money";

export const metadata: Metadata = { title: "Mis clips" };
export const dynamic = "force-dynamic";

export default async function MisClipsPage() {
  const user = await requireRole("CLIPPER");
  const submissions = await db.submission.findMany({
    where: { clipperId: user.id },
    orderBy: { submittedAt: "desc" },
    include: {
      campaign: { select: { id: true, title: true } },
      snapshots: { orderBy: { capturedAt: "desc" }, take: 1 },
      earnings: { where: { status: { not: "VOIDED" } }, select: { clipperCents: true } },
    },
    take: 200,
  });

  return (
    <>
      <PageHeader title="Mis clips" description="Estado de los clips que enviaste a campañas." />
      {submissions.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="Aún no enviaste clips"
          description="Elige una campaña, publica tu clip en TikTok y envíanos el enlace."
          action={
            <Button asChild className="h-11 px-5">
              <Link href="/clipero/campanas">Explorar campañas</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3">
          {submissions.map((s) => (
            <li key={s.id} className="border-border bg-card space-y-2 rounded-2xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/clipero/campanas/${s.campaign.id}`}
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  {s.campaign.title}
                </Link>
                <SubmissionStatusBadge status={s.status} />
              </div>
              <p className="text-muted-foreground flex flex-wrap gap-x-3 text-sm">
                <a
                  href={safeVideoHref(s.videoUrl)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline underline-offset-4"
                >
                  Ver en TikTok
                </a>
                <span>Enviado {formatDateTime(s.submittedAt)}</span>
              </p>
              {s.status === "REJECTED" && s.rejectionReason && (
                <p className="text-destructive text-sm">Motivo: {s.rejectionReason}</p>
              )}
              {s.status === "APPROVED" &&
                (s.snapshots[0] ? (
                  <p className="text-sm">
                    <span className="font-medium tabular-nums">
                      {formatNumber(s.snapshots[0].viewCount)}
                    </span>{" "}
                    vistas verificadas · ganado{" "}
                    <span className="font-medium tabular-nums">
                      {formatUSD(s.earnings.reduce((a, e) => a + e.clipperCents, 0))}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      · actualizado {formatDateTime(s.snapshots[0].capturedAt)}
                    </span>
                  </p>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Aprobado: verificaremos sus vistas con TikTok en las próximas horas.
                  </p>
                ))}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
