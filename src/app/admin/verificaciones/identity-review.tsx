"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewIdentityAction } from "@/server/actions/identity";
import { initialActionState } from "@/server/actions/types";

export function IdentityReview({ userId }: { userId: string }) {
  const [rejecting, setRejecting] = useState(false);
  const [state, action, pending] = useActionState(reviewIdentityAction, initialActionState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  if (rejecting) {
    return (
      <form action={action} className="space-y-2">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="decision" value="REJECTED" />
        <Label htmlFor={`reason-${userId}`}>Motivo (lo verá el usuario)</Label>
        <Textarea
          id={`reason-${userId}`}
          name="reason"
          required
          minLength={5}
          maxLength={300}
          rows={2}
          placeholder="Ej.: la foto del frente está borrosa"
        />
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" className="h-10" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <X />} Rechazar
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            onClick={() => setRejecting(false)}
          >
            Volver
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="decision" value="APPROVED" />
        <Button type="submit" variant="brand" className="h-10" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Check />} Aprobar
        </Button>
      </form>
      <Button type="button" variant="outline" className="h-10" onClick={() => setRejecting(true)}>
        <X /> Rechazar
      </Button>
    </div>
  );
}
