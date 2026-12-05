"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { chatDayKey, formatChatDay, formatMessageTime } from "@/lib/messages/time";
import { MESSAGE_MAX_LENGTH } from "@/lib/messages/rules";
import { cn } from "@/lib/utils";
import { sendMessageAction } from "@/server/actions/messages";
import { initialActionState } from "@/server/actions/types";

type Msg = { id: string; body: string; mine: boolean; createdAt: Date };

const REFRESH_MS = 8000;

/** Mensajes de una conversación + caja para escribir. Se actualiza sola cada pocos segundos. */
export function Thread({
  conversationId,
  side,
  messages,
  canSend,
  closedReason,
}: {
  conversationId: string;
  side: "ADVERTISER" | "CLIPPER";
  messages: Msg[];
  canSend: boolean;
  closedReason?: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(sendMessageAction, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = messages[messages.length - 1]?.id;

  // Baja al último mensaje cuando llega uno nuevo.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
    else if (state.message) toast.error(state.message);
  }, [state]);

  // Al abrir la conversación se marca como leída en el servidor, pero el menú lateral (layout)
  // ya se pintó con el contador anterior: refrescamos una vez para actualizarlo.
  useEffect(() => {
    router.refresh();
  }, [conversationId, router]);

  // Actualización periódica mientras la pestaña está visible (sin WebSockets).
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-4 py-4 sm:px-6"
        role="log"
        aria-live="polite"
        aria-label="Mensajes"
      >
        {messages.length === 0 && (
          <p className="text-muted-foreground py-10 text-center text-sm">
            Todavía no hay mensajes. Escribe el primero.
          </p>
        )}
        {messages.map((m, i) => {
          const newDay =
            i === 0 || chatDayKey(messages[i - 1]!.createdAt) !== chatDayKey(m.createdAt);
          const grouped = !newDay && messages[i - 1]!.mine === m.mine;
          return (
            <div key={m.id}>
              {newDay && (
                <p className="text-muted-foreground my-4 text-center font-mono text-[10px] tracking-[0.14em] uppercase">
                  {formatChatDay(m.createdAt)}
                </p>
              )}
              <div
                className={cn("flex", m.mine ? "justify-end" : "justify-start", !grouped && "mt-3")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed sm:max-w-[70%]",
                    m.mine
                      ? "bg-brand text-brand-foreground rounded-br-md"
                      : "bg-muted text-foreground rounded-bl-md",
                  )}
                >
                  <p className="break-words whitespace-pre-wrap">{m.body}</p>
                  <p
                    className={cn(
                      "mt-0.5 text-right text-[10px] tabular-nums",
                      m.mine ? "text-brand-foreground/70" : "text-muted-foreground",
                    )}
                  >
                    {formatMessageTime(m.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="border-border border-t p-3 sm:p-4">
        {canSend ? (
          <form ref={formRef} action={formAction} className="flex items-end gap-2">
            <input type="hidden" name="conversationId" value={conversationId} />
            <input type="hidden" name="side" value={side} />
            <label htmlFor="chat-body" className="sr-only">
              Mensaje
            </label>
            <textarea
              id="chat-body"
              name="body"
              required
              rows={1}
              maxLength={MESSAGE_MAX_LENGTH}
              placeholder="Escribe un mensaje…"
              className="border-input bg-background focus-visible:ring-ring/50 field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-xl border px-3.5 py-2.5 text-sm outline-none focus-visible:ring-[3px]"
              onKeyDown={(e) => {
                // Enter envía; Shift+Enter hace un salto de línea.
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (e.currentTarget.value.trim()) formRef.current?.requestSubmit();
                }
              }}
            />
            <Button
              type="submit"
              variant="brand"
              size="icon"
              disabled={pending}
              aria-label="Enviar"
              className="size-11 shrink-0"
            >
              <SendHorizontal aria-hidden="true" />
            </Button>
          </form>
        ) : (
          <p className="text-muted-foreground text-center text-sm">
            {closedReason ?? "Ya no puedes escribir en esta conversación."}
          </p>
        )}
      </div>
    </div>
  );
}
