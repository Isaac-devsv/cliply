"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { env } from "@/lib/env";
import { parseUSDToCents } from "@/lib/money";
import { payoutDetailsSchema } from "@/lib/payouts/schema";
import { limit } from "@/server/rate-limit";
import { createPayoutRequest, savePayoutMethod } from "@/server/payouts/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

export async function savePayoutMethodAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("CLIPPER");
    if (!(await limit(`payout-method:${user.id}`, 5, 60 * 60_000))) {
      return {
        ok: false,
        message: "Cambiaste tus datos de pago muchas veces. Intenta en una hora.",
      };
    }
    const raw = Object.fromEntries(
      [
        "method",
        "bankName",
        "accountHolder",
        "accountType",
        "accountNumber",
        "provider",
        "phone",
      ].map((k) => [k, fd.get(k) ?? undefined]),
    );
    const parsed = payoutDetailsSchema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors = z.flattenError(parsed.error).fieldErrors as Record<
        string,
        string[] | undefined
      >;
      return { ok: false, message: "Revisa tus datos de pago.", fieldErrors };
    }
    await savePayoutMethod(user.id, parsed.data);
    revalidatePath("/clipero/billetera");
    return { ok: true, message: "Datos de pago guardados" };
  } catch (e) {
    return toActionError(e, "wallet.method");
  }
}

export async function requestPayoutAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await assertRole("CLIPPER");
    const amountCents = parseUSDToCents(
      z
        .string()
        .max(20)
        .parse(fd.get("amount") ?? ""),
    );
    if (amountCents === null) {
      return {
        ok: false,
        message: "Escribe un monto válido.",
        fieldErrors: { amount: ["Monto inválido"] },
      };
    }
    if (!(await limit(`payout:${user.id}`, 5, 10 * 60_000))) {
      return { ok: false, message: "Demasiados intentos. Espera unos minutos." };
    }
    await createPayoutRequest({ clipperId: user.id, amountCents, minCents: env.MIN_PAYOUT_CENTS });
    revalidatePath("/clipero", "layout");
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Solicitud enviada. Te avisaremos cuando se pague." };
  } catch (e) {
    return toActionError(e, "wallet.payout");
  }
}
