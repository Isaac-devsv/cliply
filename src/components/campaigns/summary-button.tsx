"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateSummaryAction } from "@/server/actions/campaigns";
import { initialActionState } from "@/server/actions/types";

export function SummaryButton({
  campaignId,
  hasSummary,
}: {
  campaignId: string;
  hasSummary: boolean;
}) {
  const [state, action, pending] = useActionState(generateSummaryAction, initialActionState);
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
  return (
    <form action={action}>
      <input type="hidden" name="campaignId" value={campaignId} />
      <Button type="submit" variant={hasSummary ? "outline" : "default"} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {pending ? "Analizando…" : hasSummary ? "Actualizar resumen" : "Resumen de campaña"}
      </Button>
    </form>
  );
}
