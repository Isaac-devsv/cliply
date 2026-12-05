"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deletionSchema, privacySchema, profileSchema } from "@/lib/account/schema";
import { assertUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { limit } from "@/server/rate-limit";
import { deleteAvatarFile, saveAvatar } from "@/server/storage";
import { requestAccountDeletion, updatePrivacy, updateProfile } from "@/server/account/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await assertUser();
    if (!(await limit(`profile:${user.id}`, 30, 60 * 60_000))) {
      return { ok: false, message: "Demasiados cambios seguidos. Intenta en un rato." };
    }
    const parsed = profileSchema.safeParse({
      name: formData.get("name") ?? "",
      bio: formData.get("bio") ?? "",
    });
    if (!parsed.success) {
      return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
    }
    await updateProfile({ userId: user.id, ...parsed.data });
    revalidatePath("/", "layout");
    return { ok: true, message: "Perfil actualizado." };
  } catch (e) {
    return toActionError(e, "updateProfile");
  }
}

export async function updatePrivacyAction(input: unknown): Promise<ActionState> {
  try {
    const user = await assertUser();
    const data = privacySchema.parse(input);
    await updatePrivacy({ userId: user.id, ...data });
    revalidatePath("/cuenta/privacidad");
    revalidatePath("/clipero");
    return { ok: true, message: "Preferencia guardada." };
  } catch (e) {
    return toActionError(e, "updatePrivacy");
  }
}

export async function requestDeletionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await assertUser();
    if (!(await limit(`deletion:${user.id}`, 3, 3_600_000)))
      return { ok: false, message: "Demasiados intentos. Prueba más tarde." };
    const parsed = deletionSchema.safeParse({
      confirm: formData.get("confirm"),
      reason: formData.get("reason") || undefined,
    });
    if (!parsed.success) {
      return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
    }
    const r = await requestAccountDeletion({ userId: user.id, reason: parsed.data.reason });
    return {
      ok: true,
      message: r.alreadyRequested
        ? "Ya habías solicitado la eliminación; la estamos procesando."
        : "Recibimos tu solicitud. Te escribiremos en un plazo de 30 días.",
    };
  } catch (e) {
    return toActionError(e, "requestDeletion");
  }
}

/** Sube o cambia la foto de perfil. */
export async function uploadAvatarAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    if (!(await limit(`avatar:${user.id}`, 20, 60 * 60_000))) {
      return { ok: false, message: "Demasiados cambios seguidos. Intenta en un rato." };
    }
    const file = fd.get("avatar");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Elige una foto." };
    }
    const key = await saveAvatar(file);
    const prev = await db.user.findUnique({ where: { id: user.id }, select: { image: true } });
    await db.user.update({ where: { id: user.id }, data: { image: key } });
    if (prev?.image) await deleteAvatarFile(prev.image);
    revalidatePath("/", "layout");
    return { ok: true, message: "Foto actualizada." };
  } catch (e) {
    return toActionError(e, "uploadAvatar");
  }
}

export async function removeAvatarAction(): Promise<ActionState> {
  try {
    const user = await assertUser();
    const prev = await db.user.findUnique({ where: { id: user.id }, select: { image: true } });
    await db.user.update({ where: { id: user.id }, data: { image: null } });
    if (prev?.image) await deleteAvatarFile(prev.image);
    revalidatePath("/", "layout");
    return { ok: true, message: "Foto quitada." };
  } catch (e) {
    return toActionError(e, "removeAvatar");
  }
}
