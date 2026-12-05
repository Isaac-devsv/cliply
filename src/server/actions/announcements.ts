"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { announcementSchema } from "@/lib/announcements/schema";
import {
  createAnnouncement,
  deleteAnnouncement,
  setAnnouncementPinned,
} from "@/server/announcements/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+$/i);

function revalidateAll() {
  revalidatePath("/admin/anuncios");
  revalidatePath("/clipero", "layout");
  revalidatePath("/anunciante", "layout");
}

export async function createAnnouncementAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const user = await assertRole("ADMIN");
    const parsed = announcementSchema.safeParse({
      title: fd.get("title") ?? "",
      body: fd.get("body") ?? "",
      audience: fd.get("audience"),
      pinned: fd.get("pinned") === "on",
    });
    if (!parsed.success) {
      return {
        ok: false,
        message: "Revisa los campos marcados.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      };
    }
    await createAnnouncement(user.id, parsed.data);
    revalidateAll();
    return { ok: true, message: "Anuncio publicado." };
  } catch (e) {
    return toActionError(e, "announcements.create");
  }
}

export async function pinAnnouncementAction(id: string, pinned: boolean): Promise<ActionState> {
  try {
    const user = await assertRole("ADMIN");
    await setAnnouncementPinned(user.id, idSchema.parse(id), pinned);
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return toActionError(e, "announcements.pin");
  }
}

export async function deleteAnnouncementAction(id: string): Promise<ActionState> {
  try {
    const user = await assertRole("ADMIN");
    await deleteAnnouncement(user.id, idSchema.parse(id));
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return toActionError(e, "announcements.delete");
  }
}
