"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { generateBrief, type BriefResult } from "@/lib/ai/brief";
import { getBriefModel } from "@/lib/ai/brief-model";
import { getSummaryModel } from "@/lib/ai/summary-model";
import { describeAiError } from "@/lib/ai/client";
import { assertRole } from "@/lib/auth/guards";
import {
  briefRequestSchema,
  campaignInputSchema,
  campaignIntentSchema,
} from "@/lib/campaigns/schema";
import { limit } from "@/server/rate-limit";
import {
  cancelUnfundedCampaign,
  closeCampaign,
  createCampaign,
  deleteDraft,
  pauseCampaign,
  resumeCampaign,
  updateCampaign,
} from "@/server/campaigns/service";
import { generateCampaignSummary } from "@/server/campaigns/summary";
import { getAdvertiserContext } from "@/server/campaigns/advertiser";
import { createDeposit } from "@/server/deposits/service";
import { saveProof } from "@/server/storage";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+$/i);

// ─── Brief Builder ───────────────────────────────────────────────

export type BriefActionState =
  | { ok: true; result: BriefResult }
  | { ok: false; message: string; fieldErrors?: Record<string, string[] | undefined> };

export async function generateBriefAction(payload: unknown): Promise<BriefActionState> {
  try {
    const user = await assertRole("ADVERTISER");
    const parsed = briefRequestSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Completa el objetivo de la campaña antes de generar el brief.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      };
    }
    if (!(await limit(`brief:${user.id}`, 10, 10 * 60_000))) {
      return { ok: false, message: "Generaste muchos briefs seguidos. Espera unos minutos." };
    }
    const result = await generateBrief(parsed.data, getBriefModel(), (e) =>
      console.error("[brief]", describeAiError(e)),
    );
    return { ok: true, result };
  } catch (e) {
    const err = toActionError(e, "brief");
    return { ok: false, message: err.message ?? "Error" };
  }
}

// ─── Crear / editar ──────────────────────────────────────────────

export async function saveCampaignAction(input: {
  campaignId?: string;
  intent: unknown;
  values: unknown;
}): Promise<ActionState> {
  let target: string;
  try {
    const user = await assertRole("ADVERTISER");
    const intent = campaignIntentSchema.parse(input.intent);
    const ctx = await getAdvertiserContext(user.id);
    const parsed = campaignInputSchema(intent, undefined, { political: ctx.political }).safeParse(
      input.values,
    );
    if (!parsed.success) {
      return {
        ok: false,
        message: "Revisa los campos marcados.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      };
    }
    const values = parsed.data;
    // Gobierno y Político solo los usan cuentas aprobadas de ese tipo; una cuenta política
    // siempre publica como política.
    if (ctx.political) values.vertical = "POLITICAL";
    else if (
      (values.vertical === "GOVERNMENT" || values.vertical === "POLITICAL") &&
      values.vertical !== ctx.vertical
    ) {
      return {
        ok: false,
        message: "Ese tipo de anunciante requiere una cuenta verificada por el equipo.",
        fieldErrors: { vertical: ["Elige otro tipo de anunciante"] },
      };
    }
    if (intent === "submit" && !ctx.fiscalReady) {
      return {
        ok: false,
        message:
          "Completa tu información fiscal (menú Información fiscal) antes de enviar la campaña a fondeo. Puedes guardarla como borrador.",
      };
    }
    const campaign = input.campaignId
      ? await updateCampaign(idSchema.parse(input.campaignId), user.id, values, intent, undefined, {
          political: ctx.political,
        })
      : await createCampaign(user.id, values, intent, undefined, { political: ctx.political });
    revalidatePath("/anunciante", "layout");
    target =
      intent === "submit"
        ? `/anunciante/campanas/${campaign.id}/fondear`
        : `/anunciante/campanas/${campaign.id}`;
  } catch (e) {
    return toActionError(e, "campaign.save");
  }
  redirect(target);
}

// ─── Cambios de estado ───────────────────────────────────────────

async function statusAction(
  formData: FormData,
  fn: (id: string, advertiserId: string) => Promise<unknown>,
  context: string,
  success: string,
): Promise<ActionState> {
  try {
    const user = await assertRole("ADVERTISER");
    const id = idSchema.parse(formData.get("campaignId"));
    await fn(id, user.id);
    revalidatePath("/anunciante", "layout");
    return { ok: true, message: success };
  } catch (e) {
    return toActionError(e, context);
  }
}

export async function pauseCampaignAction(_p: ActionState, fd: FormData) {
  return statusAction(fd, pauseCampaign, "campaign.pause", "Campaña pausada");
}
export async function resumeCampaignAction(_p: ActionState, fd: FormData) {
  return statusAction(fd, resumeCampaign, "campaign.resume", "Campaña reanudada");
}
export async function cancelCampaignAction(_p: ActionState, fd: FormData) {
  return statusAction(fd, cancelUnfundedCampaign, "campaign.cancel", "Campaña cancelada");
}

export async function cancelActiveCampaignAction(_p: ActionState, fd: FormData) {
  return statusAction(
    fd,
    (id, advertiserId) =>
      closeCampaign({ campaignId: id, advertiserId, actorId: advertiserId, to: "CANCELLED" }),
    "campaign.cancel_active",
    "Campaña cancelada. El saldo sin usar volvió a tu saldo en Cliply.",
  );
}

export async function deleteCampaignAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const res = await statusAction(fd, deleteDraft, "campaign.delete", "Borrador eliminado");
  if (res.ok) redirect("/anunciante/campanas");
  return res;
}

// ─── Fondeo (transferencia + comprobante) ────────────────────────

export async function submitDepositAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let campaignId: string;
  try {
    const user = await assertRole("ADVERTISER");
    campaignId = idSchema.parse(fd.get("campaignId"));
    const file = fd.get("proof");
    if (!(file instanceof File) || file.size === 0) {
      return {
        ok: false,
        message: "Adjunta el comprobante.",
        fieldErrors: { proof: ["Adjunta el comprobante de la transferencia"] },
      };
    }
    if (!(await getAdvertiserContext(user.id)).fiscalReady) {
      return {
        ok: false,
        message: "Completa tu información fiscal antes de fondear la campaña.",
      };
    }
    if (!(await limit(`deposit:${user.id}`, 10, 10 * 60_000))) {
      return { ok: false, message: "Demasiados intentos. Espera unos minutos." };
    }
    const proofUrl = await saveProof(file);
    await createDeposit({ campaignId, advertiserId: user.id, proofUrl });
    revalidatePath("/anunciante", "layout");
    revalidatePath("/admin/depositos");
  } catch (e) {
    return toActionError(e, "deposit.create");
  }
  redirect(`/anunciante/campanas/${campaignId}?fondeo=enviado`);
}

const summarySchema = z.object({ campaignId: z.string().min(1).max(40) });

/** "Resumen de campaña": la IA redacta sobre métricas calculadas; sin IA, plantilla. */
export async function generateSummaryAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("ADVERTISER");
    const { campaignId } = summarySchema.parse({ campaignId: fd.get("campaignId") });
    if (!(await limit(`summary:${user.id}`, 20, 3_600_000))) {
      return { ok: false, message: "Generaste muchos resúmenes. Intenta en un rato." };
    }
    const { cached } = await generateCampaignSummary(
      { campaignId, advertiserId: user.id },
      { model: getSummaryModel() },
    );
    revalidatePath(`/anunciante/campanas/${campaignId}`);
    return {
      ok: true,
      message: cached
        ? "Este es el resumen más reciente (se actualiza cada 10 minutos)."
        : "Resumen listo.",
    };
  } catch (e) {
    return toActionError(e, "generateSummary");
  }
}
