"use client";

import { useActionState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { decideApplicationAction } from "@/server/actions/applications";
import { initialActionState, type ActionState } from "@/server/actions/types";

// El aviso va dentro de la acción: al admitir, estos botones se desmontan (revalidación)
// antes de que un efecto alcance a correr.
async function decideWithToast(p: ActionState, fd: FormData): Promise<ActionState> {
  const res = await decideApplicationAction(p, fd);
  if (res.message) (res.ok ? toast.success : toast.error)(res.message);
  return res;
}

export function DecideButtons({
  applicationId,
  status,
  clipperName,
}: {
  applicationId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  clipperName: string;
}) {
  const [, action, pending] = useActionState(decideWithToast, initialActionState);
  if (status === "APPROVED") return null;
  return (
    <form action={action} className="flex gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <Button
        type="submit"
        name="decision"
        value="APPROVED"
        size="sm"
        disabled={pending}
        aria-label={`Admitir a ${clipperName}`}
      >
        {pending ? <Loader2 className="animate-spin" /> : <Check />} Admitir
      </Button>
      {status === "PENDING" && (
        <Button
          type="submit"
          name="decision"
          value="REJECTED"
          size="sm"
          variant="outline"
          disabled={pending}
          aria-label={`Rechazar a ${clipperName}`}
        >
          <X /> Rechazar
        </Button>
      )}
    </form>
  );
}
