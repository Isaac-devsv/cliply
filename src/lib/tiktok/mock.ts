import { createHash } from "node:crypto";
import { TikTokApiError, type TikTokClient, type TikTokUser, type TikTokVideo } from "./types";
import { canonicalVideoUrl, videoIdTimestamp } from "./url";

/**
 * TikTok simulado (TIKTOK_MODE=mock) para desarrollo y demos sin la app aprobada.
 * Determinista: el mismo usuario/video produce siempre los mismos datos, y las vistas
 * solo crecen con el tiempo (curva de saturación), igual que un video real.
 * El "access token" mock es `mock:<openId>`.
 */

function seed(text: string): number {
  return createHash("sha256").update(text).digest().readUInt32BE(0);
}

export function mockOpenId(userId: string): string {
  return `mock_${createHash("sha256").update(userId).digest("hex").slice(0, 16)}`;
}

export function mockUser(openId: string): TikTokUser {
  const s = seed(openId);
  return {
    openId,
    displayName: `Clipero ${openId.slice(-4).toUpperCase()}`,
    username: `clipero_${openId.slice(-6)}`,
    followerCount: 800 + (s % 49_200), // 800 – 50,000
    avatarUrl: null,
  };
}

/**
 * Vistas simuladas en el instante `now`: crecen rápido al inicio y se saturan
 * (≈63 % del techo a las 48 h). Nunca decrecen.
 */
export function mockViews(videoId: string, createTime: number, now: number = Date.now()) {
  const s = seed(videoId);
  const ceiling = 5_000 + (s % 95_000); // 5k – 100k
  const hours = Math.max(0, (now / 1000 - createTime) / 3600);
  const views = Math.floor(ceiling * (1 - Math.exp(-hours / 48)));
  const likeRatio = 0.04 + ((s >>> 8) % 60) / 1000; // 4 % – 10 %
  return { viewCount: views, likeCount: Math.floor(views * likeRatio) };
}

const CAPTIONS = [
  "Lo mejor del episodio en 30 segundos 🔥",
  "No esperaba este final 😂",
  "Guarda este consejo para después",
];

function tokenOpenId(accessToken: string): string {
  if (!accessToken.startsWith("mock:"))
    throw new TikTokApiError("access_token_invalid", "Token mock inválido");
  return accessToken.slice(5);
}

export function createMockTikTokClient(opts: { now?: () => number } = {}): TikTokClient {
  const now = opts.now ?? Date.now;
  return {
    mode: "mock",
    getAuthorizeUrl() {
      throw new Error("El modo mock no usa OAuth");
    },
    async exchangeCode() {
      throw new Error("El modo mock no usa OAuth");
    },
    async refresh() {
      throw new Error("El modo mock no usa OAuth");
    },
    async revoke() {},
    async getUser(accessToken) {
      return mockUser(tokenOpenId(accessToken));
    },
    async queryVideos(accessToken, videoIds) {
      const openId = tokenOpenId(accessToken);
      const user = mockUser(openId);
      return videoIds.slice(0, 20).map((id): TikTokVideo => {
        const createTime = videoIdTimestamp(id) ?? Math.floor(now() / 1000);
        const s = seed(id);
        return {
          id,
          createTime,
          title: "",
          description: `${CAPTIONS[s % CAPTIONS.length]} #parati`,
          coverImageUrl: null,
          shareUrl: canonicalVideoUrl(user.username!, id),
          ...mockViews(id, createTime, now()),
        };
      });
    },
  };
}
