"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fiscalSchema } from "@/lib/advertiser/fiscal";
import { assertRole } from "@/lib/auth/guards";
import { saveFiscalInfo } from "@/server/advertiser/fiscal";
import { limit } from "@/server/rate-limit";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

export async function saveFiscalAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("ADVERTISER");
    if (!(await limit(`fiscal:${user.id}`, 10, 3_600_000))) {
      return { ok: false, message: "Demasiados cambios seguidos. Intenta en un rato." };
    }
    const raw = Object.fromEntries(
      [...fd.entries()].filter(([, v]) => typeof v === "string") as [string, string][],
    );
    const parsed = fiscalSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Revisa los campos marcados.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
      };
    }
    await saveFiscalInfo(user.id, parsed.data);
    revalidatePath("/anunciante", "layout");
    return { ok: true, message: "Información fiscal guardada." };
  } catch (e) {
    return toActionError(e, "fiscal.save");
  }
}
