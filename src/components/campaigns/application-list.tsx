import Link from "next/link";
import type { listApplicationsForAdvertiser } from "@/server/campaigns/applications";
import { formatDate } from "@/lib/dates";
import { formatCompactNumber, formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import { StartChatButton } from "@/components/messages/start-chat-button";
import { DecideButtons } from "./decide-buttons";

type Item = Awaited<ReturnType<typeof listApplicationsForAdvertiser>>[number];

const STATUS: Record<Item["status"], { label: string; className: string }> = {
  PENDING: { label: "Por revisar", className: "bg-warning/15 border-warning/50" },
  APPROVED: { label: "Admitido", className: "bg-success/15 border-success/50" },
  REJECTED: { label: "Rechazado", className: "bg-muted border-border" },
};

/** Lista de postulantes con su perfil público (nunca correo ni datos personales). */
export function ApplicationList({
  items,
  showCampaign = false,
}: {
  items: Item[];
  showCampaign?: boolean;
}) {
  return (
    <ul className="divide-border divide-y">
      {items.map((a) => {
        const tiktok = a.clipper.clipperProfile?.socialAccounts[0];
        const niches = a.clipper.clipperProfile?.niches ?? [];
        const name = a.clipper.name ?? a.clipper.publicCode;
        const s = STATUS[a.status];
        return (
          <li
            key={a.id}
            className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{name}</span>
                <span className="text-muted-foreground font-mono text-xs">
                  {a.clipper.publicCode}
                </span>
                <span
                  className={cn("rounded-md border px-2 py-0.5 text-xs font-medium", s.className)}
                >
                  {s.label}
                </span>
              </p>
              <p className="text-muted-foreground text-sm">
                {tiktok
                  ? `@${tiktok.username} · ${formatCompactNumber(tiktok.followerCount)} seguidores`
                  : "Sin TikTok conectado"}
                {" · "}
                {formatNumber(a.clipper._count.submissions)} clips aprobados en Cliply
              </p>
              {niches.length > 0 && (
                <p className="text-muted-foreground text-xs">{niches.join(" · ")}</p>
              )}
              {showCampaign && (
                <p className="text-xs">
                  Campaña:{" "}
                  <Link
                    href={`/anunciante/campanas/${a.campaign.id}`}
                    className="underline underline-offset-4"
                  >
                    {a.campaign.title}
                  </Link>
                </p>
              )}
              {a.message && <p className="text-sm italic">“{a.message}”</p>}
              <p className="text-muted-foreground text-xs">
                Se postuló el {formatDate(a.createdAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <StartChatButton
                side="ADVERTISER"
                campaignId={a.campaign.id}
                clipperId={a.clipper.id}
              />
              <DecideButtons applicationId={a.id} status={a.status} clipperName={name} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
