"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { AuthError, assertRole, assertUser } from "@/lib/auth/guards";
import { hasRole } from "@/lib/auth/roles";
import {
  getPublicClipperProfile,
  setFollow,
  type PublicClipperProfile,
} from "@/server/clippers/profile";
import { startDirectConversation } from "@/server/messages/service";
import { limit } from "@/server/rate-limit";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9_]+$/i);

/** Cualquiera con rol de clipero o anunciante puede ver perfiles y seguir cliperos. */
async function assertMember() {
  const user = await assertUser();
  if (!hasRole(user.roles, "CLIPPER") && !hasRole(user.roles, "ADVERTISER")) {
    throw new AuthError("FORBIDDEN");
  }
  return user;
}

export async function getClipperProfileAction(
  clipperId: string,
): Promise<{ ok: true; profile: PublicClipperProfile } | { ok: false; message: string }> {
  try {
    const user = await assertMember();
    const profile = await getPublicClipperProfile(idSchema.parse(clipperId), user.id);
    return { ok: true, profile };
  } catch (e) {
    const err = toActionError(e, "clippers.profile");
    return { ok: false, message: err.message ?? "No pudimos abrir el perfil." };
  }
}

export async function setFollowAction(
  clipperId: string,
  follow: boolean,
): Promise<{ ok: true; following: boolean; followers: number } | { ok: false; message: string }> {
  try {
    const user = await assertMember();
    if (!(await limit(`follow:${user.id}`, 60, 3_600_000))) {
      return { ok: false, message: "Demasiados cambios seguidos. Intenta en un rato." };
    }
    const r = await setFollow({
      followerId: user.id,
      clipperId: idSchema.parse(clipperId),
      follow,
    });
    return { ok: true, ...r };
  } catch (e) {
    const err = toActionError(e, "clippers.follow");
    return { ok: false, message: err.message ?? "No pudimos actualizar." };
  }
}

/** Clipero: abre la conversación directa con otro clipero y va a ella. */
export async function startDirectConversationAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  let id: string;
  try {
    const user = await assertRole("CLIPPER");
    const targetId = idSchema.parse(fd.get("clipperId"));
    if (!(await limit(`chat-start:${user.id}`, 30, 3_600_000))) {
      return {
        ok: false,
        message: "Demasiadas conversaciones nuevas seguidas. Intenta en un rato.",
      };
    }
    id = (await startDirectConversation({ actorId: user.id, targetId })).id;
  } catch (e) {
    return toActionError(e, "messages.startDirect");
  }
  redirect(`/clipero/mensajes/${id}`);
}
