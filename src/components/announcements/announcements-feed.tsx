import { Bell, Pin } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { listAnnouncements, markAnnouncementsRead } from "@/server/announcements/service";
import { RefreshOnMount } from "./refresh-on-mount";

const URL_RE = /(https:\/\/[^\s<>"']+)/g;

/** Texto plano con los enlaces https clicables (sin HTML del autor). */
function Linkified({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_RE).map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-brand break-all underline underline-offset-4"
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

/**
 * Canal de anuncios de Cliply (solo lectura). Al abrirlo se marcan como leídos; los que
 * llegaron desde la última visita se resaltan como "Nuevo".
 */
export async function AnnouncementsFeed({
  role,
  user,
}: {
  role: "CLIPPER" | "ADVERTISER";
  user: { id: string; announcementsReadAt: Date | null };
}) {
  const items = await listAnnouncements(role);
  const lastRead = user.announcementsReadAt;
  const hadUnread = items.some((a) => !lastRead || a.createdAt > lastRead);
  await markAnnouncementsRead(user.id);

  return (
    <div className="space-y-6">
      {hadUnread && <RefreshOnMount />}
      <PageHeader
        title="Anuncios"
        description="Novedades de Cliply: campañas nuevas, cambios y avisos importantes."
      />
      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Todavía no hay anuncios"
          description="Cuando el equipo de Cliply publique novedades, aparecerán aquí."
        />
      ) : (
        <ol className="mx-auto max-w-2xl space-y-3">
          {items.map((a) => {
            const fresh = !lastRead || a.createdAt > lastRead;
            return (
              <li
                key={a.id}
                className={cn(
                  "bg-card rounded-2xl border p-5",
                  a.pinned ? "border-brand/50" : "border-border",
                )}
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {a.pinned && (
                    <span className="bg-brand/15 text-brand inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                      <Pin className="size-3" aria-hidden="true" /> Fijado
                    </span>
                  )}
                  {fresh && (
                    <span className="bg-brand text-brand-foreground rounded-full px-2 py-0.5 text-[11px] font-semibold">
                      Nuevo
                    </span>
                  )}
                  <time
                    dateTime={a.createdAt.toISOString()}
                    className="text-muted-foreground text-xs"
                  >
                    {formatDateTime(a.createdAt)}
                  </time>
                </div>
                <h2 className="font-heading text-lg font-semibold">{a.title}</h2>
                <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed whitespace-pre-line">
                  <Linkified text={a.body} />
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
