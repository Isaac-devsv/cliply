"use client";

import { useActionState, useEffect, useTransition } from "react";
import { Archive, Loader2, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCampaignChannelAction, setChannelArchivedAction } from "@/server/actions/community";
import { initialActionState } from "@/server/actions/types";

export function CreateChannelForm({ campaignId, defaultName }: { campaignId: string; defaultName: string }) {
  const [state, action, pending] = useActionState(createCampaignChannelAction, initialActionState);
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="campaignId" value={campaignId} />
      <label className="sr-only" htmlFor={`name-${campaignId}`}>
        Nombre del chat
      </label>
      <Input
        id={`name-${campaignId}`}
        name="name"
        defaultValue={defaultName}
        maxLength={80}
        className="h-10 min-w-56 flex-1"
        required
      />
      <Button type="submit" variant="brand" className="h-10" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Plus />} Crear chat
      </Button>
    </form>
  );
}

export function ArchiveButton({ channelId, archived }: { channelId: string; archived: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setChannelArchivedAction(channelId, !archived);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message ?? "No se pudo cambiar");
        })
      }
    >
      {archived ? <RotateCcw /> : <Archive />} {archived ? "Reabrir" : "Cerrar"}
    </Button>
  );
}
