"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TICKET_BODY_MAX, TICKET_CATEGORY_LABELS, TICKET_SUBJECT_MAX } from "@/lib/support/rules";
import { createTicketAction } from "@/server/actions/support";
import { initialActionState } from "@/server/actions/types";
import { AttachmentInput } from "./attachment-input";

export function NewTicketForm({ role }: { role: "CLIPPER" | "ADVERTISER" }) {
  const [state, action, pending] = useActionState(createTicketAction, initialActionState);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  useEffect(() => {
    if (!state.ok && state.message) toast.error(state.message);
  }, [state]);

  return (
    <form
      action={action}
      className="border-border bg-card flex flex-col gap-5 rounded-2xl border p-5 sm:p-6"
      aria-labelledby="new-ticket-title"
    >
      <input type="hidden" name="role" value={role} />
      <div className="flex items-center gap-3">
        <span className="bg-primary/15 text-primary grid size-10 place-items-center rounded-xl">
          <Ticket className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id="new-ticket-title" className="font-semibold">
            Solicitar nuevo ticket
          </h2>
          <p className="text-muted-foreground text-sm">
            El equipo de Cliply te responde aquí mismo.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ticket-category">Categoría</Label>
        <select
          id="ticket-category"
          name="category"
          defaultValue=""
          aria-invalid={!!err("category")}
          className="border-input bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-10 rounded-xl border px-3 text-sm outline-none focus-visible:ring-3"
        >
          <option value="" disabled>
            Selecciona una categoría
          </option>
          {Object.entries(TICKET_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {err("category") && <p className="text-destructive text-xs">{err("category")}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ticket-subject">Asunto</Label>
        <Input
          id="ticket-subject"
          name="subject"
          maxLength={TICKET_SUBJECT_MAX}
          placeholder="Describe brevemente el problema"
          aria-invalid={!!err("subject")}
        />
        {err("subject") && <p className="text-destructive text-xs">{err("subject")}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ticket-body">Mensaje</Label>
        <Textarea
          id="ticket-body"
          name="body"
          rows={5}
          maxLength={TICKET_BODY_MAX}
          placeholder="Explica con detalle lo que necesitas..."
          aria-invalid={!!err("body")}
        />
        {err("body") && <p className="text-destructive text-xs">{err("body")}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">
          Captura <span className="text-muted-foreground font-normal">(opcional)</span>
        </span>
        <AttachmentInput />
      </div>

      <Button
        type="submit"
        variant="brand"
        size="lg"
        disabled={pending}
        className="self-start px-5"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Solicitar nuevo ticket
      </Button>
    </form>
  );
}
