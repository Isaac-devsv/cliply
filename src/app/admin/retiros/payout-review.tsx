"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Hourglass, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  payPayoutAction,
  processingPayoutAction,
  rejectPayoutAction,
} from "@/server/actions/admin-money";
import { initialActionState, type ActionState } from "@/server/actions/types";

function useToast(state: ActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function PayoutReview({
  payoutId,
  amount,
  requested,
}: {
  payoutId: string;
  amount: string;
  requested: boolean;
}) {
  const [mode, setMode] = useState<"pay" | "reject">("pay");
  const [pState, pay, paying] = useActionState(payPayoutAction, initialActionState);
  const [rState, reject, rejecting] = useActionState(rejectPayoutAction, initialActionState);
  const [gState, processing, marking] = useActionState(processingPayoutAction, initialActionState);
  useToast(pState);
  useToast(rState);
  useToast(gState);

  if (mode === "reject") {
    return (
      <form action={reject} className="space-y-2">
        <input type="hidden" name="payoutId" value={payoutId} />
        <Label htmlFor={`reason-${payoutId}`}>Motivo (lo verá el clipero)</Label>
        <Textarea
          id={`reason-${payoutId}`}
          name="reason"
          required
          minLength={5}
          maxLength={500}
          rows={2}
        />
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" className="h-10" disabled={rejecting}>
            {rejecting ? <Loader2 className="animate-spin" /> : <X />} Rechazar
          </Button>
          <Button type="button" variant="ghost" className="h-10" onClick={() => setMode("pay")}>
            Volver
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <form
        action={pay}
        className="space-y-2"
        onSubmit={(e) => {
          if (!window.confirm(`¿Confirmas que enviaste ${amount} al clipero?`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="payoutId" value={payoutId} />
        <Label htmlFor={`ref-${payoutId}`}>Referencia del pago</Label>
        <Input
          id={`ref-${payoutId}`}
          name="reference"
          required
          minLength={3}
          maxLength={100}
          autoComplete="off"
          className="h-10"
          placeholder="Número de operación"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-10" disabled={paying}>
            {paying ? <Loader2 className="animate-spin" /> : <Check />} Marcar pagado
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => setMode("reject")}
          >
            <X /> Rechazar
          </Button>
        </div>
      </form>
      {requested && (
        <form action={processing}>
          <input type="hidden" name="payoutId" value={payoutId} />
          <Button type="submit" variant="ghost" size="sm" disabled={marking}>
            {marking ? <Loader2 className="animate-spin" /> : <Hourglass />} Marcar en proceso
          </Button>
        </form>
      )}
    </div>
  );
}
