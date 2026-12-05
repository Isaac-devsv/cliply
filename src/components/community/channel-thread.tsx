"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ChatComposer, ChatGif } from "@/components/chat/chat-composer";
import { UserAvatar } from "@/components/user-avatar";
import { BOT_NAME, CHANNEL_MESSAGE_MAX, botSegments } from "@/lib/community/rules";
import { chatDayKey, formatChatDay, formatMessageTime } from "@/lib/messages/time";
import { cn } from "@/lib/utils";
import { deleteChannelMessageAction, postChannelMessageAction } from "@/server/actions/community";
import { initialActionState } from "@/server/actions/types";

export type ChannelMsg = {
  id: string;
  bot: boolean;
  mine: boolean;
  deleted: boolean;
  body: string;
  gifUrl: string | null;
  createdAt: Date;
  campaign: { id: string; title: string; status: string; confidential: boolean } | null;
  author: { id: string; name: string; image: string | null; badge: string | null } | null;
};

const REFRESH_MS = 8000;
const LINKIFY_RE = /(https:\/\/[^\s<>"']{4,300})/g;

function UserText({ text }: { text: string }) {
  const parts = text.split(LINKIFY_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={p}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="text-brand break-all underline underline-offset-2"
          >
            {p}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function BotText({ text }: { text: string }) {
  return (
    <>
      {botSegments(text).map((s, i) =>
        "href" in s ? (
          <Link
            key={i}
            href={s.href}
            className="text-brand font-semibold underline underline-offset-2"
          >
            {s.text}
          </Link>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

/** Mensajes de un canal de la comunidad + caja para escribir (si se puede). */
export function ChannelThread({
  slug,
  role,
  messages,
  canWrite,
  canModerate,
  readOnlyReason,
  campaignBase,
}: {
  slug: string;
  role: "CLIPPER" | "ADVERTISER" | "ADMIN";
  messages: ChannelMsg[];
  canWrite: boolean;
  canModerate: boolean;
  readOnlyReason: string;
  campaignBase: string | null;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(postChannelMessageAction, initialActionState);
  const [deleting, startDelete] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = messages[messages.length - 1]?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  useEffect(() => {
    if (!state.ok && state.message) toast.error(state.message);
  }, [state]);

  useEffect(() => {
    router.refresh();
  }, [slug, router]);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5"
        role="log"
        aria-live="polite"
        aria-label="Mensajes del canal"
      >
        {messages.length === 0 && (
          <p className="text-muted-foreground py-10 text-center text-sm">
            Todavía no hay mensajes. {canWrite ? "¡Escribe el primero!" : ""}
          </p>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || chatDayKey(prev.createdAt) !== chatDayKey(m.createdAt);
          const sameAuthor =
            !newDay &&
            prev &&
            prev.bot === m.bot &&
            prev.author?.id === m.author?.id &&
            new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
          const name = m.bot ? BOT_NAME : (m.author?.name ?? "Usuario");
          const canDelete = !m.deleted && !m.bot && (m.mine || canModerate);
          return (
            <div key={m.id}>
              {newDay && (
                <p className="text-muted-foreground my-4 text-center font-mono text-[10px] tracking-[0.14em] uppercase">
                  {formatChatDay(m.createdAt)}
                </p>
              )}
              <div
                className={cn(
                  "group hover:bg-muted/40 relative flex gap-3 rounded-xl px-2 py-1",
                  !sameAuthor && "mt-2",
                )}
              >
                <div className="w-9 shrink-0">
                  {!sameAuthor && <UserAvatar bot={m.bot} image={m.author?.image} name={name} />}
                </div>
                <div className="min-w-0 flex-1">
                  {!sameAuthor && (
                    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className={cn("font-semibold", m.bot && "text-brand")}>{name}</span>
                      {(m.bot || m.author?.badge) && (
                        <span className="bg-brand/15 text-brand rounded px-1.5 py-px text-[10px] font-semibold tracking-wide uppercase">
                          {m.bot ? "Bot" : m.author?.badge}
                        </span>
                      )}
                      <span className="text-muted-foreground text-[11px] tabular-nums">
                        {formatMessageTime(m.createdAt)}
                      </span>
                    </p>
                  )}
                  {m.deleted ? (
                    <p className="text-muted-foreground text-sm italic">Mensaje eliminado</p>
                  ) : (
                    <>
                      {m.body && (
                        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                          {m.bot ? <BotText text={m.body} /> : <UserText text={m.body} />}
                        </p>
                      )}
                      {m.gifUrl && <ChatGif url={m.gifUrl} />}
                      {m.campaign && campaignBase && (
                        <Link
                          href={`${campaignBase}/${m.campaign.id}`}
                          className="border-brand/40 bg-brand/10 hover:bg-brand/15 mt-2 flex max-w-md items-center gap-3 rounded-xl border p-3 text-sm transition-colors"
                        >
                          {m.campaign.confidential && (
                            <Lock className="size-4 shrink-0" aria-hidden="true" />
                          )}
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {m.campaign.title}
                          </span>
                          <span className="text-brand inline-flex items-center gap-1 text-xs font-semibold">
                            Ver campaña <ArrowRight className="size-3.5" aria-hidden="true" />
                          </span>
                        </Link>
                      )}
                    </>
                  )}
                </div>
                {canDelete && (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() =>
                      startDelete(async () => {
                        const r = await deleteChannelMessageAction(m.id, role);
                        if (!r.ok) toast.error(r.message ?? "No se pudo eliminar");
                      })
                    }
                    className="text-muted-foreground hover:text-destructive focus-visible:ring-ring/50 absolute top-1 right-1 rounded-md p-1.5 opacity-0 outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2"
                    aria-label={m.mine ? "Eliminar mi mensaje" : `Eliminar mensaje de ${name}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="border-border border-t p-3 sm:p-4">
        {canWrite ? (
          <ChatComposer
            action={formAction}
            pending={pending}
            maxLength={CHANNEL_MESSAGE_MAX}
            resetKey={state.ok ? state : null}
            placeholder="Escribe en el canal…"
          >
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="role" value={role} />
          </ChatComposer>
        ) : (
          <p className="text-muted-foreground flex items-center justify-center gap-2 text-center text-sm">
            <Lock className="size-4" aria-hidden="true" /> {readOnlyReason}
          </p>
        )}
      </div>
    </div>
  );
}
