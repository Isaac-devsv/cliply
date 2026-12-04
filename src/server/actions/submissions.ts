"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { describeAiError, aiModel } from "@/lib/ai/client";
import { getModerationModel } from "@/lib/ai/moderation-model";
import { assertRole } from "@/lib/auth/guards";
import { limit } from "@/server/rate-limit";
import { getTikTokClient } from "@/lib/tiktok";
import {
  approveSubmission,
  createSubmission,
  moderateSubmission,
  rejectSubmission,
  requeueForModeration,
} from "@/server/submissions/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+$/i);

/** Corre la moderación después de responder (la IA puede tardar varios segundos). */
function moderateLater(submissionId: string) {
  after(async () => {
    try {
      await moderateSubmission(submissionId, getModerationModel(), {
        modelName: aiModel(),
        onError: (e) => console.error("[moderation]", describeAiError(e)),
      });
      revalidatePath("/admin/revision");
      revalidatePath("/clipero/clips");
    } catch (e) {
      console.error("[moderation]", e instanceof Error ? e.name : "error");
    }
  });
}

const submitSchema = z.object({
  campaignId: idSchema,
  videoUrl: z.string().trim().min(10, { error: "Pega el enlace de tu video" }).max(500),
  disclosure: z.literal("on", {
    error: "Confirma que activaste la etiqueta de contenido de marca",
  }),
  mockCaption: z.string().max(2200).optional(),
});

export async function submitClipAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("CLIPPER");
    const parsed = submitSchema.safeParse({
      campaignId: fd.get("campaignId"),
      videoUrl: fd.get("videoUrl"),
      disclosure: fd.get("disclosure") ?? undefined,
      mockCaption: fd.get("mockCaption") ?? undefined,
    });
    if (!parsed.success) {
      const fieldErrors = z.flattenError(parsed.error).fieldErrors;
      return {
        ok: false,
        message: Object.values(fieldErrors).flat()[0] ?? "Revisa los datos del envío.",
        fieldErrors,
      };
    }
    if (!(await limit(`submit:${user.id}`, 20, 60 * 60_000))) {
      return { ok: false, message: "Enviaste muchos clips seguidos. Espera un rato." };
    }
    const sub = await createSubmission(
      {
        clipperId: user.id,
        campaignId: parsed.data.campaignId,
        videoUrl: parsed.data.videoUrl,
        disclosureConfirmed: true,
        mockCaption: parsed.data.mockCaption,
      },
      { tiktok: getTikTokClient() },
    );
    moderateLater(sub.id);
    revalidatePath("/clipero", "layout");
    revalidatePath("/admin/revision");
    return { ok: true, message: "¡Clip enviado! Lo revisaremos pronto." };
  } catch (e) {
    return toActionError(e, "submission.create");
  }
}

export async function approveSubmissionAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const submissionId = idSchema.parse(fd.get("submissionId"));
    await approveSubmission({
      submissionId,
      adminId: admin.id,
      overridePolitical: fd.get("overridePolitical") === "on",
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/clipero/clips");
    return { ok: true, message: "Clip aprobado: ya empieza a contar vistas" };
  } catch (e) {
    return toActionError(e, "submission.approve");
  }
}

export async function rejectSubmissionAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const submissionId = idSchema.parse(fd.get("submissionId"));
    const reason = z.string().parse(fd.get("reason") ?? "");
    await rejectSubmission({ submissionId, adminId: admin.id, reason });
    revalidatePath("/admin", "layout");
    revalidatePath("/clipero/clips");
    return { ok: true, message: "Clip rechazado" };
  } catch (e) {
    return toActionError(e, "submission.reject");
  }
}

export async function reanalyzeSubmissionAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const submissionId = idSchema.parse(fd.get("submissionId"));
    if (!(await limit(`reanalyze:${admin.id}`, 30, 10 * 60_000))) {
      return { ok: false, message: "Demasiados reanálisis seguidos. Espera unos minutos." };
    }
    await requeueForModeration({ submissionId, adminId: admin.id });
    await moderateSubmission(submissionId, getModerationModel(), {
      modelName: aiModel(),
      onError: (e) => console.error("[moderation]", describeAiError(e)),
    });
    revalidatePath("/admin/revision");
    return { ok: true, message: "Análisis actualizado" };
  } catch (e) {
    return toActionError(e, "submission.reanalyze");
  }
}
