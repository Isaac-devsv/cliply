"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { applyToCampaign, decideApplication } from "@/server/campaigns/applications";
import { limit } from "@/server/rate-limit";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+$/i);

export async function applyToCampaignAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("CLIPPER");
    const campaignId = idSchema.parse(fd.get("campaignId"));
    const message = z
      .string()
      .trim()
      .max(500, { error: "Máximo 500 caracteres" })
      .refine((v) => !/[<>]/.test(v), { error: "No uses < ni >" })
      .safeParse(fd.get("message") ?? "");
    if (!message.success) {
      return { ok: false, message: message.error.issues[0]?.message ?? "Mensaje inválido" };
    }
    if (!(await limit(`apply:${user.id}`, 30, 3_600_000))) {
      return { ok: false, message: "Demasiadas postulaciones seguidas. Intenta en un rato." };
    }
    await applyToCampaign({ campaignId, clipperId: user.id, message: message.data });
    revalidatePath(`/clipero/campanas/${campaignId}`);
    revalidatePath("/anunciante", "layout");
    return { ok: true, message: "¡Listo! Te avisaremos aquí cuando el anunciante decida." };
  } catch (e) {
    return toActionError(e, "application.apply");
  }
}

export async function decideApplicationAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("ADVERTISER");
    const applicationId = idSchema.parse(fd.get("applicationId"));
    const decision = z.enum(["APPROVED", "REJECTED"]).parse(fd.get("decision"));
    await decideApplication({ applicationId, advertiserId: user.id, decision });
    revalidatePath("/anunciante", "layout");
    revalidatePath("/clipero", "layout");
    return {
      ok: true,
      message:
        decision === "APPROVED" ? "Clipero admitido en la campaña." : "Postulación rechazada.",
    };
  } catch (e) {
    return toActionError(e, "application.decide");
  }
}
