"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { MESSAGE_MAX_LENGTH } from "@/lib/messages/rules";
import { sendMessage, startConversation, type ChatSide } from "@/server/messages/service";
import { limit } from "@/server/rate-limit";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+$/i);
const sideSchema = z.enum(["ADVERTISER", "CLIPPER"]);

const BASE: Record<ChatSide, string> = {
  ADVERTISER: "/anunciante/mensajes",
  CLIPPER: "/clipero/mensajes",
};

/** Clipero: abre la conversación con el anunciante de una campaña y va a ella. */
export async function startClipperConversationAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  let id: string;
  try {
    const user = await assertRole("CLIPPER");
    const campaignId = idSchema.parse(fd.get("campaignId"));
    if (!(await limit(`chat-start:${user.id}`, 30, 3_600_000))) {
      return {
        ok: false,
        message: "Demasiadas conversaciones nuevas seguidas. Intenta en un rato.",
      };
    }
    id = (await startConversation({ side: "CLIPPER", actorId: user.id, campaignId })).id;
  } catch (e) {
    return toActionError(e, "messages.start");
  }
  redirect(`${BASE.CLIPPER}/${id}`);
}

/** Anunciante: abre la conversación con un clipero de su campaña y va a ella. */
export async function startAdvertiserConversationAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  let id: string;
  try {
    const user = await assertRole("ADVERTISER");
    const campaignId = idSchema.parse(fd.get("campaignId"));
    const clipperId = idSchema.parse(fd.get("clipperId"));
    if (!(await limit(`chat-start:${user.id}`, 60, 3_600_000))) {
      return {
        ok: false,
        message: "Demasiadas conversaciones nuevas seguidas. Intenta en un rato.",
      };
    }
    id = (await startConversation({ side: "ADVERTISER", actorId: user.id, campaignId, clipperId }))
      .id;
  } catch (e) {
    return toActionError(e, "messages.start");
  }
  redirect(`${BASE.ADVERTISER}/${id}`);
}

export async function sendMessageAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const side = sideSchema.parse(fd.get("side"));
    const user = await assertRole(side);
    const conversationId = idSchema.parse(fd.get("conversationId"));
    const body = z
      .string()
      .max(MESSAGE_MAX_LENGTH + 500)
      .parse(fd.get("body") ?? "");
    if (!(await limit(`chat-send:${user.id}`, 60, 600_000))) {
      return { ok: false, message: "Estás enviando muchos mensajes seguidos. Espera un momento." };
    }
    const gifUrl = (fd.get("gifUrl") as string | null) || null;
    await sendMessage({ conversationId, senderId: user.id, side, body, gifUrl });
    revalidatePath(`${BASE[side]}/${conversationId}`);
    revalidatePath("/anunciante", "layout");
    revalidatePath("/clipero", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e, "messages.send");
  }
}
