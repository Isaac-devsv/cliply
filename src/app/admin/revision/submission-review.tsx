"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  approveSubmissionAction,
  reanalyzeSubmissionAction,
  rejectSubmissionAction,
} from "@/server/actions/submissions";
import { initialActionState, type ActionState } from "@/server/actions/types";

function useToast(state: ActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function SubmissionReview({
  submissionId,
  flagged,
  canReanalyze,
  politicalCampaign = false,
}: {
  submissionId: string;
  flagged: boolean;
  canReanalyze: boolean;
  /** Campaña de una cuenta política verificada: lo político es esperado, se revisa el resto. */
  politicalCampaign?: boolean;
}) {
  const [mode, setMode] = useState<"approve" | "reject">("approve");
  const [override, setOverride] = useState(false);
  const [aState, approve, approving] = useActionState(approveSubmissionAction, initialActionState);
  const [rState, reject, rejecting] = useActionState(rejectSubmissionAction, initialActionState);
  const [nState, reanalyze, reanalyzing] = useActionState(
    reanalyzeSubmissionAction,
    initialActionState,
  );
  useToast(aState);
  useToast(rState);
  useToast(nState);

  if (mode === "reject") {
    return (
      <form action={reject} className="space-y-2">
        <input type="hidden" name="submissionId" value={submissionId} />
        <Label htmlFor={`reason-${submissionId}`}>Motivo del rechazo (lo verá el clipero)</Label>
        <Textarea
          id={`reason-${submissionId}`}
          name="reason"
          required
          minLength={5}
          maxLength={500}
          rows={2}
          placeholder="Ej.: Falta el hashtag obligatorio y la etiqueta de contenido de marca"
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
    <div className="space-y-3">
      <form action={approve} className="space-y-3">
        <input type="hidden" name="submissionId" value={submissionId} />
        {flagged && (
          <div className="border-warning/50 bg-warning/10 flex items-start gap-2 rounded-xl border p-3">
            <Checkbox
              id={`override-${submissionId}`}
              name="overridePolitical"
              checked={override}
              onCheckedChange={(v) => setOverride(v === true)}
              className="mt-0.5"
            />
            <Label
              htmlFor={`override-${submissionId}`}
              className="block text-sm leading-relaxed font-normal"
            >
              {politicalCampaign ? (
                <>
                  Campaña política verificada: vi el video y confirmo que cumple la ley electoral,
                  las reglas de la campaña y lleva la etiqueta de contenido de marca.
                </>
              ) : (
                <>
                  Vi el video y confirmo que <strong>no</strong> es contenido político ni electoral.
                </>
              )}
            </Label>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-10" disabled={approving || (flagged && !override)}>
            {approving ? <Loader2 className="animate-spin" /> : <Check />} Aprobar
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
      {canReanalyze && (
        <form action={reanalyze}>
          <input type="hidden" name="submissionId" value={submissionId} />
          <Button type="submit" variant="ghost" size="sm" disabled={reanalyzing}>
            {reanalyzing ? <Loader2 className="animate-spin" /> : <RefreshCw />} Volver a analizar
          </Button>
        </form>
      )}
    </div>
  );
}
