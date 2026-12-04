"use client";

import { useActionState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  cancelActiveCampaignAction,
  cancelCampaignAction,
  deleteCampaignAction,
  pauseCampaignAction,
  resumeCampaignAction,
} from "@/server/actions/campaigns";
import { initialActionState, type ActionState } from "@/server/actions/types";

type Kind = "pause" | "resume" | "cancel" | "cancelActive" | "delete";

const CONFIG: Record<
  Kind,
  {
    action: (p: ActionState, fd: FormData) => Promise<ActionState>;
    label: string;
    variant: "default" | "outline" | "destructive" | "ghost";
    confirm?: string;
  }
> = {
  pause: { action: pauseCampaignAction, label: "Pausar", variant: "outline" },
  resume: { action: resumeCampaignAction, label: "Reanudar", variant: "default" },
  cancel: {
    action: cancelCampaignAction,
    label: "Cancelar campaña",
    variant: "ghost",
    confirm: "¿Cancelar esta campaña? No se podrá reactivar.",
  },
  cancelActive: {
    action: cancelActiveCampaignAction,
    label: "Cancelar campaña",
    variant: "ghost",
    confirm:
      "¿Cancelar esta campaña? Dejará de pagar vistas y el saldo sin usar del escrow volverá a tu saldo en Cliply. Las ganancias ya generadas se pagan a los cliperos.",
  },
  delete: {
    action: deleteCampaignAction,
    label: "Eliminar borrador",
    variant: "ghost",
    confirm: "¿Eliminar este borrador? Esta acción no se puede deshacer.",
  },
};

export function CampaignActionButton({ kind, campaignId }: { kind: Kind; campaignId: string }) {
  const cfg = CONFIG[kind];
  const [state, action, pending] = useActionState(cfg.action, initialActionState);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (cfg.confirm && !window.confirm(cfg.confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="campaignId" value={campaignId} />
      <Button
        type="submit"
        variant={cfg.variant}
        className={
          kind === "cancel" || kind === "cancelActive" || kind === "delete"
            ? "text-destructive h-10"
            : "h-10"
        }
        disabled={pending}
      >
        {pending && <Loader2 className="animate-spin" />}
        {cfg.label}
      </Button>
    </form>
  );
}
