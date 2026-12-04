"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { requestDeletionAction, updatePrivacyAction } from "@/server/actions/account";
import { initialActionState } from "@/server/actions/types";

export function RankingSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id="ranking-label" className="text-sm font-medium">
          Aparecer en el ranking de cliperos
        </p>
        <p id="ranking-hint" className="text-muted-foreground text-xs">
          Se muestra tu @ de TikTok, tu código y tus vistas verificadas. Nunca tu correo ni tus
          ganancias.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="ranking-label"
        aria-describedby="ranking-hint"
        disabled={pending}
        onClick={() => {
          const next = !on;
          setOn(next);
          startTransition(async () => {
            const r = await updatePrivacyAction({ showInRanking: next });
            if (r.ok) toast.success(r.message);
            else {
              setOn(!next);
              toast.error(r.message ?? "No se pudo guardar");
            }
          });
        }}
        className={cn(
          "focus-visible:ring-ring inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors outline-none focus-visible:ring-2 disabled:opacity-60",
          on ? "bg-brand" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "bg-background size-5 rounded-full shadow transition-transform",
            on && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}

export function DeletionForm() {
  const [state, action, pending] = useActionState(requestDeletionAction, initialActionState);
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    else if (!state.ok && state.message) toast.error(state.message);
  }, [state]);
  if (state.ok) {
    return (
      <p role="status" className="text-sm">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="reason" label="¿Por qué te vas? (opcional)">
        {(a) => <Textarea {...a} name="reason" maxLength={500} rows={2} />}
      </Field>
      <Field
        id="confirm"
        label={
          <>
            Escribe <strong>ELIMINAR</strong> para confirmar
          </>
        }
        error={state.fieldErrors?.confirm?.[0]}
      >
        {(a) => <Input {...a} name="confirm" autoComplete="off" className={inputClass} />}
      </Field>
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "Enviando…" : "Solicitar eliminación"}
      </Button>
    </form>
  );
}
