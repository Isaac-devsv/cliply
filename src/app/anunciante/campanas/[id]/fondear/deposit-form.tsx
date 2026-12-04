"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { submitDepositAction } from "@/server/actions/campaigns";
import { initialActionState } from "@/server/actions/types";

export function DepositForm({ campaignId }: { campaignId: string }) {
  const [state, action, pending] = useActionState(submitDepositAction, initialActionState);
  const err = state.fieldErrors?.proof?.[0];

  useEffect(() => {
    if (!state.ok && state.message && !err) toast.error(state.message);
  }, [state, err]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="campaignId" value={campaignId} />
      <div className="space-y-1.5">
        <Label htmlFor="proof">Comprobante de la transferencia</Label>
        <input
          id="proof"
          name="proof"
          type="file"
          required
          accept="application/pdf,image/png,image/jpeg,image/webp"
          aria-invalid={Boolean(err)}
          aria-describedby={err ? "proof-hint proof-error" : "proof-hint"}
          className="border-input file:bg-secondary file:text-secondary-foreground block w-full rounded-lg border p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-2 file:text-sm file:font-medium"
        />
        <p id="proof-hint" className="text-muted-foreground text-xs">
          PDF o imagen (PNG, JPG, WebP), máximo 5 MB. Solo lo ve el equipo de Cliply.
        </p>
        {err && (
          <p id="proof-error" className="text-destructive text-sm">
            {err}
          </p>
        )}
      </div>
      <Button type="submit" className="h-11 w-full sm:w-auto" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Upload />}
        Enviar comprobante
      </Button>
    </form>
  );
}
