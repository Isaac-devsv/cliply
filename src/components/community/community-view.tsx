import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Hash, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import type { CommunityRole } from "@/lib/community/rules";
import { NotFoundError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { listChannels, openChannel } from "@/server/community/service";
import { ChannelThread } from "./channel-thread";

const CONFIG: Record<CommunityRole, { base: string; campaignBase: string | null; title: string }> =
  {
    CLIPPER: { base: "/clipero/comunidad", campaignBase: "/clipero/campanas", title: "Comunidad" },
    ADVERTISER: {
      base: "/anunciante/comunidad",
      campaignBase: "/anunciante/campanas",
      title: "Chats de campaña",
    },
    ADMIN: { base: "/admin/comunidad", campaignBase: "/admin/campanas", title: "Comunidad" },
  };

type ChannelItem = Awaited<ReturnType<typeof listChannels>>[number];

function channelIcon(c: Pick<ChannelItem, "kind" | "archived" | "campaignStatus">) {
  if (c.kind === "CAMPAIGN_FEED") return "📢";
  if (c.kind === "GENERAL") return "💬";
  if (c.kind === "NEWCOMERS") return "👋";
  if (c.archived || c.campaignStatus === "COMPLETED" || c.campaignStatus === "CANCELLED")
    return "🚫";
  return c.campaignStatus === "ACTIVE" ? "💰" : "📅";
}

function ChannelLink({ c, base, active }: { c: ChannelItem; base: string; active: boolean }) {
  return (
    <Link
      href={`${base}/${c.slug}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
        active ? "bg-sidebar-accent font-semibold" : "hover:bg-muted/60",
        c.archived && "opacity-60",
      )}
    >
      <span aria-hidden="true" className="w-5 text-center">
        {channelIcon(c)}
      </span>
      <span className={cn("min-w-0 flex-1 truncate", c.unread > 0 && !active && "font-semibold")}>
        {c.name}
      </span>
      {c.unread > 0 && !active && (
        <span className="bg-brand text-brand-foreground rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums">
          {c.unread > 99 ? "99+" : c.unread}
          <span className="sr-only"> sin leer</span>
        </span>
      )}
    </Link>
  );
}

/** Canales de la comunidad: lista a la izquierda y el canal abierto a la derecha. */
export async function CommunityView({
  role,
  userId,
  slug,
}: {
  role: CommunityRole;
  userId: string;
  slug?: string;
}) {
  const cfg = CONFIG[role];
  let open: Awaited<ReturnType<typeof openChannel>> | null = null;
  if (slug) {
    try {
      open = await openChannel(slug, userId, role);
    } catch (e) {
      if (e instanceof NotFoundError) notFound();
      throw e;
    }
  }
  const channels = await listChannels(userId, role);
  const general = channels.filter((c) => c.kind !== "CAMPAIGN");
  const campaign = channels.filter((c) => c.kind === "CAMPAIGN");

  if (channels.length === 0) {
    return (
      <>
        <h1 className="mb-4 text-2xl font-bold sm:text-3xl">{cfg.title}</h1>
        <EmptyState
          icon={Hash}
          title="Aún no tienes chats de campaña"
          description="Marca «Solicitar chat de campaña para la comunidad» en tu campaña y el equipo de Cliply lo crea por ti."
        />
      </>
    );
  }

  return (
    <>
      <div className={cn("mb-4", open && "hidden md:block")}>
        <h1 className="text-2xl font-bold sm:text-3xl">{cfg.title}</h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          {role === "ADVERTISER"
            ? "Habla con los cliperos de tus campañas en sus chats."
            : "Conversa con otros cliperos, conoce las campañas nuevas y resuelve dudas."}
        </p>
      </div>
      <div className="border-border bg-card grid h-[calc(100dvh-13rem)] min-h-[28rem] overflow-hidden rounded-2xl border grid-cols-1 md:h-[calc(100dvh-12rem)] md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <nav
          aria-label="Canales"
          className={cn(
            "border-border min-h-0 space-y-4 overflow-y-auto p-2 md:border-r",
            open && "hidden md:block",
          )}
        >
          {general.length > 0 && (
            <div>
              <p className="text-muted-foreground px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider uppercase">
                Comunidad
              </p>
              {general.map((c) => (
                <ChannelLink key={c.id} c={c} base={cfg.base} active={c.slug === slug} />
              ))}
            </div>
          )}
          {campaign.length > 0 && (
            <div>
              <p className="text-muted-foreground px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider uppercase">
                Chats de campaña
              </p>
              {campaign.map((c) => (
                <ChannelLink key={c.id} c={c} base={cfg.base} active={c.slug === slug} />
              ))}
            </div>
          )}
        </nav>

        {open ? (
          <section aria-label={`Canal ${open.channel.name}`} className="flex min-h-0 flex-col">
            <header className="border-border flex items-center gap-3 border-b px-3 py-3 sm:px-5">
              <Link
                href={cfg.base}
                className="hover:bg-muted -ml-1 grid size-9 place-items-center rounded-full md:hidden"
                aria-label="Volver a los canales"
              >
                <ArrowLeft className="size-4" />
              </Link>
              <span aria-hidden="true" className="text-xl">
                {channelIcon({
                  kind: open.channel.kind,
                  archived: open.channel.archived,
                  campaignStatus:
                    channels.find((c) => c.id === open.channel.id)?.campaignStatus ?? null,
                })}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{open.channel.name}</p>
                {open.channel.description && (
                  <p className="text-muted-foreground truncate text-xs">
                    {open.channel.description}
                  </p>
                )}
              </div>
            </header>
            {open.channel.kind !== "CAMPAIGN_FEED" && (
              <p className="border-border bg-muted/40 text-muted-foreground flex items-center gap-2 border-b px-4 py-2 text-xs sm:px-5">
                <ShieldCheck className="text-brand size-3.5 shrink-0" aria-hidden="true" />
                Sé amable. Nunca pagues ni cobres fuera de Cliply ni compartas contraseñas.
              </p>
            )}
            <ChannelThread
              slug={open.channel.slug}
              role={role}
              messages={open.messages}
              canWrite={open.canWrite}
              canModerate={open.canModerate}
              campaignBase={cfg.campaignBase}
              readOnlyReason={
                open.channel.archived
                  ? "Este chat está cerrado."
                  : "Canal de solo lectura: aquí publica el equipo de Cliply."
              }
            />
          </section>
        ) : (
          <div className="text-muted-foreground hidden flex-col items-center justify-center gap-3 p-8 text-center text-sm md:flex">
            <Hash className="size-8" aria-hidden="true" />
            Elige un canal para verlo.
          </div>
        )}
      </div>
    </>
  );
}
