"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { assertRole } from "@/lib/auth/guards";
import { getTikTokClient, tiktokLiveConfigured } from "@/lib/tiktok";
import { limit } from "@/server/rate-limit";
import { connectMockAccount, disconnectTikTok } from "@/server/tiktok/accounts";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

import { TIKTOK_STATE_COOKIE } from "@/lib/tiktok/constants";

export async function connectTikTokAction(): Promise<ActionState> {
  let authorizeUrl: string | null = null;
  try {
    const user = await assertRole("CLIPPER");
    if (!(await limit(`tiktok-connect:${user.id}`, 10, 60 * 60_000))) {
      return { ok: false, message: "Demasiados intentos de conexión. Intenta en un rato." };
    }
    const tiktok = getTikTokClient();
    if (tiktok.mode === "mock") {
      await connectMockAccount(user.id);
      revalidatePath("/clipero", "layout");
      return { ok: true, message: "Cuenta de TikTok (simulada) conectada" };
    }
    if (!tiktokLiveConfigured()) {
      return { ok: false, message: "La conexión con TikTok no está configurada todavía." };
    }
    // `state` anti-CSRF, ligado al usuario y de un solo uso (cookie httpOnly de 10 min).
    const state = randomBytes(24).toString("base64url");
    (await cookies()).set(TIKTOK_STATE_COOKIE, `${state}.${user.id}`, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/tiktok",
      maxAge: 600,
    });
    authorizeUrl = tiktok.getAuthorizeUrl(state);
  } catch (e) {
    return toActionError(e, "tiktok.connect");
  }
  redirect(authorizeUrl);
}

export async function disconnectTikTokAction(): Promise<ActionState> {
  try {
    const user = await assertRole("CLIPPER");
    await disconnectTikTok(user.id, getTikTokClient());
    revalidatePath("/clipero", "layout");
    return { ok: true, message: "Cuenta de TikTok desconectada" };
  } catch (e) {
    return toActionError(e, "tiktok.disconnect");
  }
}
