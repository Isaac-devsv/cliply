"use client";

import { useActionState, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveAccessAction, rejectAccessAction } from "@/server/actions/access";
import { initialActionState, type ActionState } from "@/server/actions/types";

/**
 * El aviso se lanza dentro de la acción y no en un efecto: al admitir, la fila sale de la
 * lista (revalidación) y el componente se desmonta antes de que un efecto alcance a correr.
 */
function withToast(fn: (p: ActionState, fd: FormData) => Promise<ActionState>) {
  return async (p: ActionState, fd: FormData) => {
    const res = await fn(p, fd);
    if (res.message) (res.ok ? toast.success : toast.error)(res.message);
    return res;
  };
}
const approveWithToast = withToast(approveAccessAction);
const rejectWithToast = withToast(rejectAccessAction);

export function RequestReview({ requestId, sensitive }: { requestId: string; sensitive: boolean }) {
  const [mode, setMode] = useState<"approve" | "reject">("approve");
  const [confirm, setConfirm] = useState(false);
  const [, approve, approving] = useActionState(approveWithToast, initialActionState);
  const [, reject, rejecting] = useActionState(rejectWithToast, initialActionState);

  if (mode === "reject") {
    return (
      <form action={reject} className="space-y-2">
        <input type="hidden" name="requestId" value={requestId} />
        <Label htmlFor={`note-${requestId}`}>Motivo (queda en el registro interno)</Label>
        <Textarea
          id={`note-${requestId}`}
          name="note"
          required
          minLength={5}
          maxLength={500}
          rows={2}
          placeholder="Ej.: No pudimos verificar la cuenta de TikTok"
        />
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" className="h-10" disabled={rejecting}>
            {rejecting ? <Loader2 className="animate-spin" /> : <X />} Rechazar
          </Button>
          <Button type="button" variant="ghost" className="h-10" onClick={() => setMode("approve")}>
            Volver
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form action={approve} className="space-y-3">
      <input type="hidden" name="requestId" value={requestId} />
      {sensitive && (
        <div className="border-warning/50 bg-warning/10 flex items-start gap-2 rounded-xl border p-3">
          <Checkbox
            id={`confirm-${requestId}`}
            name="confirmSensitive"
            checked={confirm}
            onCheckedChange={(v) => setConfirm(v === true)}
            className="mt-0.5"
          />
          <Label
            htmlFor={`confirm-${requestId}`}
            className="block text-sm leading-relaxed font-normal"
          >
            Verifiqué la identidad de esta entidad y que la persona está autorizada para
            representarla.
          </Label>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={approving || (sensitive && !confirm)}>
          {approving ? <Loader2 className="animate-spin" /> : <Check />} Admitir
        </Button>
        <Button type="button" variant="outline" className="h-10" onClick={() => setMode("reject")}>
          <X /> Rechazar
        </Button>
      </div>
    </form>
  );
}
