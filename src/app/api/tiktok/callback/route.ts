import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { env } from "@/lib/env";
import { DomainError } from "@/lib/errors";
import { getTikTokClient, TikTokApiError } from "@/lib/tiktok";
import { TIKTOK_STATE_COOKIE } from "@/lib/tiktok/constants";
import { saveLiveAccount } from "@/server/tiktok/accounts";

/** Callback de Login Kit: valida `state`, canjea el código y guarda la cuenta (tokens cifrados). */
export async function GET(req: NextRequest) {
  const back = (status: string) => {
    const res = NextResponse.redirect(new URL(`/clipero?tiktok=${status}`, env.APP_URL));
    res.cookies.delete({ name: TIKTOK_STATE_COOKIE, path: "/api/tiktok" });
    return res;
  };

  const user = await getCurrentUser();
  if (!user || !user.roles.includes("CLIPPER")) return back("sin-sesion");

  const params = req.nextUrl.searchParams;
  if (params.get("error")) return back("cancelado");

  const code = params.get("code");
  const state = params.get("state") ?? "";
  const [expectedState, stateUser] = (req.cookies.get(TIKTOK_STATE_COOKIE)?.value ?? "").split(".");
  const validState =
    !!code &&
    !!expectedState &&
    stateUser === user.id &&
    state.length === expectedState.length &&
    timingSafeEqual(Buffer.from(state), Buffer.from(expectedState));
  if (!validState) return back("estado-invalido");

  try {
    const tiktok = getTikTokClient();
    const tokens = await tiktok.exchangeCode(code);
    const profile = await tiktok.getUser(tokens.accessToken);
    await saveLiveAccount(user.id, tokens, profile);
    return back("conectado");
  } catch (e) {
    if (e instanceof DomainError && e.code === "ALREADY_LINKED") return back("ya-vinculada");
    // Solo el código del error: nunca tokens ni la respuesta completa.
    console.error(
      "[tiktok.callback]",
      e instanceof TikTokApiError ? e.code : e instanceof Error ? e.name : "error",
    );
    return back("error");
  }
}
