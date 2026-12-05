"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";
import { safeCallbackUrl } from "@/lib/auth/roles";
import { adminEmails, betaMode, devLoginEnabled, googleEnabled } from "@/lib/env";
import { canSignIn } from "@/server/access/service";
import { signInSchema } from "@/lib/validation/auth";
import { limit } from "@/server/rate-limit";
import { clientIp } from "@/server/request";
import type { ActionState } from "./types";

const NOT_IN_BETA =
  "Ese correo todavía no está admitido en la beta. Solicita acceso y te escribiremos cuando te admitamos.";

function continueUrl(callbackUrl?: string) {
  const target = safeCallbackUrl(callbackUrl, "");
  return target ? `/continuar?callbackUrl=${encodeURIComponent(target)}` : "/continuar";
}

export async function signInWithEmailAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    callbackUrl: formData.get("callbackUrl") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  // Evita inundar correos ajenos con enlaces y el abuso del SMTP.
  const ip = await clientIp();
  const email = parsed.data.email.toLowerCase();
  if (
    !(await limit(`signin:ip:${ip}`, 20, 15 * 60_000)) ||
    !(await limit(`signin:email:${email}`, 5, 15 * 60_000))
  ) {
    return {
      ok: false,
      message: "Demasiados intentos. Espera unos minutos y vuelve a intentarlo.",
    };
  }
  if (!(await canSignIn(email, { betaMode, adminEmails }))) {
    return { ok: false, message: NOT_IN_BETA };
  }
  try {
    await signIn("nodemailer", {
      email: parsed.data.email,
      redirectTo: continueUrl(parsed.data.callbackUrl),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return { ok: false, message: "No pudimos enviar el enlace. Intenta de nuevo en un momento." };
    }
    throw err; // redirect() de Next.js
  }
  return { ok: true };
}

export async function signInWithGoogleAction(formData: FormData): Promise<void> {
  if (!googleEnabled) throw new Error("Google no está configurado");
  const callbackUrl = formData.get("callbackUrl");
  await signIn("google", {
    redirectTo: continueUrl(typeof callbackUrl === "string" ? callbackUrl : undefined),
  });
}

export async function devSignInAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!devLoginEnabled) return { ok: false, message: "El login de desarrollo está desactivado." };
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    callbackUrl: formData.get("callbackUrl") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  if (!(await canSignIn(parsed.data.email, { betaMode, adminEmails }))) {
    return { ok: false, message: NOT_IN_BETA };
  }
  try {
    await signIn("dev-login", {
      email: parsed.data.email,
      redirectTo: continueUrl(parsed.data.callbackUrl),
    });
  } catch (err) {
    if (err instanceof AuthError) return { ok: false, message: "No se pudo iniciar sesión." };
    throw err;
  }
  return { ok: true };
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
