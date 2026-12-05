"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { identitySchema } from "@/lib/identity/schema";
import { reviewIdentity, submitIdentity } from "@/server/identity/service";
import { limit } from "@/server/rate-limit";
import { saveIdentityFile } from "@/server/storage";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

function fileOf(fd: FormData, name: string): File | null {
  const f = fd.get(name);
  return f instanceof File && f.size > 0 ? f : null;
}

export async function submitIdentityAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const role = z.enum(["CLIPPER", "ADVERTISER"]).parse(fd.get("role") ?? "CLIPPER");
    const user = await assertRole(role);
    if (!(await limit(`identity:${user.id}`, 5, 86_400_000))) {
      return { ok: false, message: "Demasiados intentos hoy. Intenta mañana." };
    }
    const parsed = identitySchema().safeParse({
      fullName: fd.get("fullName") ?? "",
      docType: fd.get("docType"),
      docNumber: fd.get("docNumber") ?? "",
      birthDate: fd.get("birthDate") ?? "",
    });
    const front = fileOf(fd, "docFront");
    const back = fileOf(fd, "docBack");
    const selfie = fileOf(fd, "selfie");
    const fieldErrors: Record<string, string[]> = parsed.success
      ? {}
      : (z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
    if (!front) fieldErrors.docFront = ["Sube la foto del frente de tu documento"];
    if (parsed.success && parsed.data.docType === "DUI" && !back) {
      fieldErrors.docBack = ["Sube la foto del reverso de tu DUI"];
    }
    if (!selfie) fieldErrors.selfie = ["Sube una selfie sosteniendo tu documento"];
    if (!parsed.success || Object.keys(fieldErrors).length > 0) {
      return { ok: false, message: "Revisa los campos marcados.", fieldErrors };
    }
    const [docFrontKey, docBackKey, selfieKey] = await Promise.all([
      saveIdentityFile(front!, "frente del documento"),
      back ? saveIdentityFile(back, "reverso del documento") : Promise.resolve(null),
      saveIdentityFile(selfie!, "selfie"),
    ]);
    await submitIdentity({ ...parsed.data, userId: user.id, docFrontKey, docBackKey, selfieKey });
    if (role === "CLIPPER") {
      revalidatePath("/clipero/verificacion");
      revalidatePath("/clipero/billetera");
    } else {
      revalidatePath("/anunciante", "layout");
    }
    return { ok: true, message: "¡Listo! Revisaremos tus datos pronto." };
  } catch (e) {
    return toActionError(e, "identity.submit");
  }
}

const reviewSchema = z.object({
  userId: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_]+$/i),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().max(300).optional(),
});

export async function reviewIdentityAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const input = reviewSchema.parse({
      userId: fd.get("userId"),
      decision: fd.get("decision"),
      reason: (fd.get("reason") as string | null) || undefined,
    });
    await reviewIdentity({ reviewerId: admin.id, ...input });
    revalidatePath("/admin/verificaciones");
    return {
      ok: true,
      message: input.decision === "APPROVED" ? "Identidad aprobada." : "Verificación rechazada.",
    };
  } catch (e) {
    return toActionError(e, "identity.review");
  }
}
