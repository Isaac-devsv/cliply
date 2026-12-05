import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { normalizeGifUrl } from "@/lib/chat/gif";
import { env } from "@/lib/env";
import { limit } from "@/server/rate-limit";

type GiphyItem = {
  id: string;
  title?: string;
  images?: Record<string, { url?: string } | undefined>;
};

/** Busca GIFs en GIPHY (o los populares si no hay búsqueda). La clave nunca llega al navegador. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!env.GIPHY_API_KEY) return NextResponse.json({ enabled: false, results: [] });
  if (!(await limit(`gifs:${user.id}`, 60, 60_000))) {
    return NextResponse.json({ error: "Demasiadas búsquedas" }, { status: 429 });
  }
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 50) ?? "";
  const params = new URLSearchParams({
    api_key: env.GIPHY_API_KEY,
    limit: "24",
    rating: "pg-13",
    ...(q ? { q, lang: "es" } : {}),
  });
  try {
    const r = await fetch(`https://api.giphy.com/v1/gifs/${q ? "search" : "trending"}?${params}`, {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(`GIPHY_${r.status}`);
    const json = (await r.json()) as { data?: GiphyItem[] };
    const results = (json.data ?? []).flatMap((g) => {
      const url = normalizeGifUrl(g.images?.fixed_height?.url);
      const preview = normalizeGifUrl(g.images?.fixed_height_small?.url) ?? url;
      return url && preview ? [{ id: g.id, url, preview, title: (g.title || "GIF").slice(0, 80) }] : [];
    });
    return NextResponse.json({ enabled: true, results });
  } catch (e) {
    console.error("[gifs]", (e as Error).message);
    return NextResponse.json({ enabled: true, results: [], error: "No pudimos cargar GIFs" });
  }
}
