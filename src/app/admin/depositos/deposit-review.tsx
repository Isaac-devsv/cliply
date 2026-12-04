"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { confirmDepositAction, rejectDepositAction } from "@/server/actions/deposits";
import { initialActionState, type ActionState } from "@/server/actions/types";

function useToast(state: ActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function DepositReview({ depositId, amount }: { depositId: string; amount: string }) {
  const [mode, setMode] = useState<"confirm" | "reject">("confirm");
  const [cState, confirm, confirming] = useActionState(confirmDepositAction, initialActionState);
  const [rState, reject, rejecting] = useActionState(rejectDepositAction, initialActionState);
  useToast(cState);
  useToast(rState);

  if (mode === "reject") {
    return (
      <form action={reject} className="space-y-2">
        <input type="hidden" name="depositId" value={depositId} />
        <Label htmlFor={`reason-${depositId}`}>Motivo del rechazo (lo verá el anunciante)</Label>
        <Textarea
          id={`reason-${depositId}`}
          name="reason"
          required
          minLength={5}
          maxLength={500}
          rows={2}
          placeholder="Ej.: El monto recibido no coincide con el comprobante"
        />
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" className="h-10" disabled={rejecting}>
            {rejecting ? <Loader2 className="animate-spin" /> : <X />} Rechazar
          </Button>
          <Button type="button" variant="ghost" className="h-10" onClick={() => setMode("confirm")}>
            Volver
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form
      action={confirm}
      className="space-y-2"
      onSubmit={(e) => {
        if (!window.confirm(`¿Confirmas que recibiste ${amount} en la cuenta bancaria?`))
          e.preventDefault();
      }}
    >
      <input type="hidden" name="depositId" value={depositId} />
      <Label htmlFor={`ref-${depositId}`}>Referencia bancaria de la transferencia</Label>
      <Input
        id={`ref-${depositId}`}
        name="providerRef"
        required
        minLength={3}
        maxLength={100}
        autoComplete="off"
        className="h-10"
        placeholder="Número de operación del banco"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={confirming}>
          {confirming ? <Loader2 className="animate-spin" /> : <Check />} Confirmar depósito
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="text-destructive h-10"
          onClick={() => setMode("reject")}
        >
          Rechazar…
        </Button>
      </div>
    </form>
  );
}
