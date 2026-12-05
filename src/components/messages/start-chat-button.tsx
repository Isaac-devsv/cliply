"use client";

import { useActionState, useEffect } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  startAdvertiserConversationAction,
  startClipperConversationAction,
} from "@/server/actions/messages";
import { initialActionState } from "@/server/actions/types";

/** Botón que abre (o retoma) la conversación de una campaña. */
export function StartChatButton(
  props:
    | {
        side: "CLIPPER";
        campaignId: string;
        label?: string;
        variant?: "outline" | "brand" | "ghost";
      }
    | {
        side: "ADVERTISER";
        campaignId: string;
        clipperId: string;
        label?: string;
        variant?: "outline" | "brand" | "ghost";
      },
) {
  const action =
    props.side === "CLIPPER" ? startClipperConversationAction : startAdvertiserConversationAction;
  const [state, formAction, pending] = useActionState(action, initialActionState);
  useEffect(() => {
    if (!state.ok && state.message) toast.error(state.message);
  }, [state]);
  return (
    <form action={formAction}>
      <input type="hidden" name="campaignId" value={props.campaignId} />
      {props.side === "ADVERTISER" && (
        <input type="hidden" name="clipperId" value={props.clipperId} />
      )}
      <Button type="submit" size="sm" variant={props.variant ?? "outline"} disabled={pending}>
        <MessageCircle aria-hidden="true" />
        {pending ? "Abriendo…" : (props.label ?? "Mensaje")}
      </Button>
    </form>
  );
}
