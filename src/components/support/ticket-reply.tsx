"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TICKET_BODY_MAX } from "@/lib/support/rules";
import { replyTicketAction, setTicketStatusAction } from "@/server/actions/support";
import { initialActionState } from "@/server/actions/types";
import { AttachmentInput } from "./attachment-input";

type Role = "CLIPPER" | "ADVERTISER" | "ADMIN";

export function TicketReply({
  role,
  ticketId,
  resolved,
}: {
  role: Role;
  ticketId: string;
  resolved: boolean;
}) {
  const [state, action, pending] = useActionState(replyTicketAction, initialActionState);
  const [sent, setSent] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (state.ok) {
      setSent((n) => n + 1);
      if (state.message) toast.success(state.message);
    } else if (state.message) toast.error(state.message);
  }, [state]);

  // Las respuestas del otro lado llegan sin recargar (sondeo suave, como en Mensajes).
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 10_000);
    return () => clearInterval(t);
  }, [router]);

  if (resolved && role === "ADMIN") {
    return (
      <div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
        <p className="text-muted-foreground text-sm">Este ticket está resuelto.</p>
        <StatusButton role={role} ticketId={ticketId} resolved />
      </div>
    );
  }

  return (
    <form
      key={sent}
      action={action}
      className="border-border bg-card flex flex-col gap-3 rounded-2xl border p-4"
    >
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="ticketId" value={ticketId} />
      <label htmlFor="ticket-reply" className="sr-only">
        Tu respuesta
      </label>
      <Textarea
        id="ticket-reply"
        name="body"
        rows={3}
        maxLength={TICKET_BODY_MAX}
        placeholder={resolved ? "Escribe para reabrir el ticket…" : "Escribe tu respuesta…"}
        aria-invalid={!!state.fieldErrors?.body}
      />
      {state.fieldErrors?.body && (
        <p className="text-destructive text-xs">{state.fieldErrors.body[0]}</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AttachmentInput compact resetKey={sent} />
        <div className="flex items-center gap-2">
          {!resolved && <StatusButton role={role} ticketId={ticketId} resolved={false} />}
          <Button type="submit" variant="brand" disabled={pending} className="px-4">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Enviar
          </Button>
        </div>
      </div>
    </form>
  );
}

function StatusButton({
  role,
  ticketId,
  resolved,
}: {
  role: Role;
  ticketId: string;
  resolved: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await setTicketStatusAction(role, ticketId, resolved ? "OPEN" : "RESOLVED");
          if (res.ok) toast.success(res.message ?? "Listo");
          else toast.error(res.message ?? "No se pudo actualizar");
        })
      }
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : resolved ? (
        <RotateCcw className="size-4" />
      ) : (
        <CheckCircle2 className="size-4" />
      )}
      {resolved ? "Reabrir" : "Marcar como resuelto"}
    </Button>
  );
}
