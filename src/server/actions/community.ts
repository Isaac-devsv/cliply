"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { CHANNEL_MESSAGE_MAX } from "@/lib/community/rules";
import {
  createCampaignChannel,
  deleteChannelMessage,
  postChannelMessage,
  setCampaignChatRequest,
  setChannelArchived,
} from "@/server/community/service";
import { limit } from "@/server/rate-limit";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const roleSchema = z.enum(["CLIPPER", "ADVERTISER", "ADMIN"]);
const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
const idSchema = z.string().regex(/^[a-z0-9_]{1,40}$/i);

const BASE = { CLIPPER: "/clipero", ADVERTISER: "/anunciante", ADMIN: "/admin" } as const;

function revalidateCommunity() {
  for (const b of Object.values(BASE)) revalidatePath(b, "layout");
}

export async function postChannelMessageAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const role = roleSchema.parse(fd.get("role"));
    const user = await assertRole(role);
    const slug = slugSchema.parse(fd.get("slug"));
    const body = z
      .string()
      .max(CHANNEL_MESSAGE_MAX + 500)
      .parse(fd.get("body") ?? "");
    const gifUrl = (fd.get("gifUrl") as string | null) || null;
    if (!(await limit(`community-send:${user.id}`, 30, 300_000))) {
      return { ok: false, message: "Estás enviando muchos mensajes seguidos. Espera un momento." };
    }
    await postChannelMessage({ slug, userId: user.id, role, body, gifUrl });
    revalidateCommunity();
    return { ok: true };
  } catch (e) {
    return toActionError(e, "community.post");
  }
}

export async function deleteChannelMessageAction(
  messageId: string,
  role: "CLIPPER" | "ADVERTISER" | "ADMIN",
): Promise<ActionState> {
  try {
    const r = roleSchema.parse(role);
    const user = await assertRole(r);
    await deleteChannelMessage({ messageId: idSchema.parse(messageId), userId: user.id, role: r });
    revalidateCommunity();
    return { ok: true, message: "Mensaje eliminado." };
  } catch (e) {
    return toActionError(e, "community.delete");
  }
}

export async function setCampaignChatRequestAction(
  campaignId: string,
  requested: boolean,
): Promise<ActionState> {
  try {
    const user = await assertRole("ADVERTISER");
    await setCampaignChatRequest({
      campaignId: idSchema.parse(campaignId),
      advertiserId: user.id,
      requested: z.boolean().parse(requested),
    });
    revalidatePath(`/anunciante/campanas/${campaignId}`);
    revalidatePath("/admin/comunidad");
    return {
      ok: true,
      message: requested
        ? "Listo: el equipo de Cliply creará el chat de tu campaña."
        : "Solicitud de chat cancelada.",
    };
  } catch (e) {
    return toActionError(e, "community.request");
  }
}

export async function createCampaignChannelAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    await createCampaignChannel({
      adminId: admin.id,
      campaignId: idSchema.parse(fd.get("campaignId")),
      name: z.string().max(120).parse(fd.get("name") ?? ""),
    });
    revalidatePath("/admin/comunidad");
    revalidateCommunity();
    return { ok: true, message: "Chat de campaña creado." };
  } catch (e) {
    return toActionError(e, "community.createChannel");
  }
}

export async function setChannelArchivedAction(
  channelId: string,
  archived: boolean,
): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    await setChannelArchived({
      adminId: admin.id,
      channelId: idSchema.parse(channelId),
      archived: z.boolean().parse(archived),
    });
    revalidatePath("/admin/comunidad");
    revalidateCommunity();
    return { ok: true, message: archived ? "Chat cerrado." : "Chat reabierto." };
  } catch (e) {
    return toActionError(e, "community.archive");
  }
}
