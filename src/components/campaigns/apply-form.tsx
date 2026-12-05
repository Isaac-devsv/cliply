"use client";

import { useActionState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { applyToCampaignAction } from "@/server/actions/applications";
import { initialActionState } from "@/server/actions/types";

export function ApplyForm({
  campaignId,
  defaultMessage,
}: {
  campaignId: string;
  defaultMessage?: string;
}) {
  const [state, action, pending] = useActionState(applyToCampaignAction, initialActionState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="campaignId" value={campaignId} />
      <div className="space-y-1.5">
        <Label htmlFor="apply-message">
          ¿Por qué encajas en esta campaña?{" "}
          <span className="text-muted-foreground font-normal">(opcional)</span>
        </Label>
        <Textarea
          id="apply-message"
          name="message"
          rows={3}
          maxLength={500}
          defaultValue={defaultMessage}
          placeholder="Ej.: Hago clips de comida para un público de 18 a 25 años; mis videos promedian 20 mil vistas."
        />
      </div>
      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={state.ok ? "text-sm" : "text-destructive text-sm"}
        >
          {state.message}
        </p>
      )}
      <Button type="submit" className="h-11" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        {defaultMessage !== undefined ? "Actualizar postulación" : "Postularme"}
      </Button>
    </form>
  );
}
