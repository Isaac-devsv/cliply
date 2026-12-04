import "server-only";
import { env } from "@/lib/env";
import { createLiveTikTokClient } from "./live";
import { createMockTikTokClient } from "./mock";
import type { TikTokClient } from "./types";

export * from "./types";

let client: TikTokClient | undefined;

export function getTikTokClient(): TikTokClient {
  if (client) return client;
  client =
    env.TIKTOK_MODE === "live"
      ? createLiveTikTokClient({
          clientKey: env.TIKTOK_CLIENT_KEY,
          clientSecret: env.TIKTOK_CLIENT_SECRET,
          redirectUri: env.TIKTOK_REDIRECT_URI,
          scopes: env.TIKTOK_SCOPES.split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        })
      : createMockTikTokClient();
  return client;
}

export function tiktokLiveConfigured(): boolean {
  return Boolean(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET && env.TIKTOK_REDIRECT_URI);
}
