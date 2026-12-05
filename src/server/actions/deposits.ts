"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { sendPendingCampaignEmails } from "@/server/community/campaign-emails";
import { confirmDeposit, rejectDeposit } from "@/server/deposits/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+$/i);

export async function confirmDepositAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const depositId = idSchema.parse(fd.get("depositId"));
    const providerRef = z
      .string()
      .max(200)
      .parse(fd.get("providerRef") ?? "");
    const res = await confirmDeposit({ depositId, adminId: admin.id, providerRef });
    revalidatePath("/admin", "layout");
    revalidatePath("/anunciante", "layout");
    revalidatePath("/campanas");
    if (res.activated) {
      revalidatePath("/clipero", "layout");
      // Avisos por correo a los cliperos, después de responder al admin.
      after(() =>
        sendPendingCampaignEmails().catch((e) => console.error("[campaign-email]", (e as Error).message)),
      );
    }
    return {
      ok: true,
      message: !res.created
        ? "Este depósito ya estaba confirmado."
        : res.activated
          ? "Depósito confirmado. La campaña quedó activa."
          : "Depósito confirmado.",
    };
  } catch (e) {
    return toActionError(e, "deposit.confirm");
  }
}

export async function rejectDepositAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const depositId = idSchema.parse(fd.get("depositId"));
    const reason = z
      .string()
      .max(1000)
      .parse(fd.get("reason") ?? "");
    await rejectDeposit({ depositId, adminId: admin.id, reason });
    revalidatePath("/admin", "layout");
    revalidatePath("/anunciante", "layout");
    return { ok: true, message: "Depósito rechazado. El anunciante verá el motivo." };
  } catch (e) {
    return toActionError(e, "deposit.reject");
  }
}
