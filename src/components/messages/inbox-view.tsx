import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessagesSquare, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { NotFoundError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  getConversation,
  listConversations,
  markConversationRead,
  type ChatSide,
} from "@/server/messages/service";
import { ConversationList, initials } from "./conversation-list";
import { Thread } from "./thread";

const CONFIG: Record<ChatSide, { base: string; campaignBase: string; empty: string }> = {
  ADVERTISER: {
    base: "/anunciante/mensajes",
    campaignBase: "/anunciante/campanas",
    empty:
      "Escribe a los cliperos de tus campañas desde Clips o Postulaciones. Sus mensajes también llegan aquí.",
  },
  CLIPPER: {
    base: "/clipero/mensajes",
    campaignBase: "/clipero/campanas",
    empty:
      "Abre una campaña y toca «Escribir al anunciante», o escribe a otro clipero desde su perfil en el ranking.",
  },
};

/**
 * Bandeja de mensajes de un lado (anunciante o clipero). En escritorio muestra la lista y la
 * conversación abierta lado a lado; en celular, una u otra.
 */
export async function InboxView({
  side,
  userId,
  activeId,
}: {
  side: ChatSide;
  userId: string;
  activeId?: string;
}) {
  const cfg = CONFIG[side];
  let conversation: Awaited<ReturnType<typeof getConversation>> | null = null;
  if (activeId) {
    try {
      await markConversationRead(activeId, userId, side);
      conversation = await getConversation(activeId, userId, side);
    } catch (e) {
      if (e instanceof NotFoundError) notFound();
      throw e;
    }
  }
  const items = await listConversations(userId, side);

  return (
    <>
      <div className={cn("mb-4", conversation && "hidden md:block")}>
        <h1 className="text-2xl font-bold sm:text-3xl">Mensajes</h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          {side === "ADVERTISER"
            ? "Conversa con los cliperos de tus campañas."
            : "Conversa con los anunciantes de tus campañas."}
        </p>
      </div>

      {items.length === 0 && !conversation ? (
        <EmptyState
          icon={MessagesSquare}
          title="Todavía no tienes conversaciones"
          description={cfg.empty}
        />
      ) : (
        <div className="border-border bg-card grid h-[calc(100dvh-13rem)] min-h-[28rem] overflow-hidden rounded-2xl border md:h-[calc(100dvh-12rem)] md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <aside
            aria-label="Conversaciones"
            className={cn(
              "border-border min-h-0 overflow-y-auto md:border-r",
              conversation && "hidden md:block",
            )}
          >
            <ConversationList items={items} basePath={cfg.base} activeId={activeId} />
          </aside>

          {conversation ? (
            <section
              aria-label={`Conversación con ${conversation.name}`}
              className="flex min-h-0 flex-col"
            >
              <header className="border-border flex items-center gap-3 border-b px-3 py-3 sm:px-5">
                <Link
                  href={cfg.base}
                  className="hover:bg-muted -ml-1 grid size-9 place-items-center rounded-full md:hidden"
                  aria-label="Volver a mensajes"
                >
                  <ArrowLeft className="size-4" />
                </Link>
                <span
                  aria-hidden="true"
                  className="bg-muted grid size-10 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold"
                >
                  {initials(conversation.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{conversation.name}</p>
                  <p className="text-muted-foreground truncate text-xs">
                    {conversation.detail}
                    {conversation.campaignId && conversation.campaignTitle && (
                      <>
                        {" · "}
                        <Link
                          href={`${cfg.campaignBase}/${conversation.campaignId}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {conversation.campaignTitle}
                        </Link>
                      </>
                    )}
                  </p>
                </div>
              </header>
              <p className="border-border bg-muted/40 text-muted-foreground flex items-center gap-2 border-b px-4 py-2 text-xs sm:px-5">
                <ShieldCheck className="text-brand size-3.5 shrink-0" aria-hidden="true" />
                Por tu seguridad, nunca pagues ni cobres fuera de Cliply ni compartas contraseñas.
              </p>
              <Thread
                conversationId={conversation.id}
                side={side}
                messages={conversation.messages}
                canSend={conversation.canSend}
                closedReason={
                  side === "CLIPPER" && conversation.kind === "CAMPAIGN"
                    ? "Esta campaña ya no admite mensajes tuyos."
                    : undefined
                }
              />
            </section>
          ) : (
            <div className="text-muted-foreground hidden flex-col items-center justify-center gap-3 p-8 text-center text-sm md:flex">
              <MessagesSquare className="size-8" aria-hidden="true" />
              Elige una conversación para verla.
            </div>
          )}
        </div>
      )}
    </>
  );
}
