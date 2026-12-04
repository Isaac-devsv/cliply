"use client";

import { useActionState, useEffect } from "react";
import { Ban, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { releaseFlagAction, voidFlagAction } from "@/server/actions/admin-money";
import { initialActionState, type ActionState } from "@/server/actions/types";

function useToast(state: ActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function FlagReview({ flagId }: { flagId: string }) {
  const [rState, release, releasing] = useActionState(releaseFlagAction, initialActionState);
  const [vState, voidIt, voiding] = useActionState(voidFlagAction, initialActionState);
  useToast(rState);
  useToast(vState);
  const busy = releasing || voiding;

  return (
    <form className="space-y-2">
      <input type="hidden" name="flagId" value={flagId} />
      <Label htmlFor={`note-${flagId}`}>Nota de la revisión (obligatoria para anular)</Label>
      <Textarea
        id={`note-${flagId}`}
        name="note"
        rows={2}
        maxLength={500}
        placeholder="Qué revisaste y por qué decides así"
      />
      <div className="flex flex-wrap gap-2">
        <Button formAction={release} type="submit" className="h-10" disabled={busy}>
          {releasing ? <Loader2 className="animate-spin" /> : <Check />} Liberar
        </Button>
        <Button
          formAction={voidIt}
          type="submit"
          variant="destructive"
          className="h-10"
          disabled={busy}
          onClick={(e) => {
            if (
              !window.confirm(
                "¿Anular? Las ganancias retenidas de este clip vuelven a la campaña y el clip queda rechazado.",
              )
            )
              e.preventDefault();
          }}
        >
          {voiding ? <Loader2 className="animate-spin" /> : <Ban />} Anular por fraude
        </Button>
      </div>
    </form>
  );
}
