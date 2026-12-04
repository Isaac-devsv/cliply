import { z } from "zod";
import { TikTokApiError, type TikTokClient, type TikTokTokens, type TikTokVideo } from "./types";

/**
 * Cliente real de TikTok (Login Kit for Web + Display API v2).
 * Docs: developers.tiktok.com/doc/login-kit-web, /doc/tiktok-api-v2-video-query
 */

const AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/";
const API = "https://open.tiktokapis.com/v2";
const VIDEO_FIELDS =
  "id,create_time,cover_image_url,share_url,video_description,title,view_count,like_count";

export type LiveConfig = {
  clientKey: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
  fetch?: typeof fetch;
};

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
  refresh_token: z.string().min(1),
  refresh_expires_in: z.number(),
  open_id: z.string().min(1),
  scope: z.string().default(""),
});
const oauthErrorSchema = z.object({
  error: z.string(),
  error_description: z.string().optional(),
  log_id: z.string().optional(),
});
const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string().optional().default(""),
  log_id: z.string().optional(),
});
const userSchema = z.object({
  data: z.object({
    user: z.object({
      open_id: z.string(),
      display_name: z.string().optional().default(""),
      username: z.string().optional(),
      follower_count: z.number().optional(),
      avatar_url: z.string().optional(),
    }),
  }),
  error: apiErrorSchema,
});
const videosSchema = z.object({
  data: z.object({
    videos: z
      .array(
        z.object({
          id: z.string(),
          create_time: z.number().optional().default(0),
          cover_image_url: z.string().optional(),
          share_url: z.string().optional().default(""),
          video_description: z.string().optional().default(""),
          title: z.string().optional().default(""),
          view_count: z.number().optional().default(0),
          like_count: z.number().optional().default(0),
        }),
      )
      .default([]),
  }),
  error: apiErrorSchema,
});

export function createLiveTikTokClient(cfg: LiveConfig): TikTokClient {
  const doFetch = cfg.fetch ?? fetch;

  async function oauth(path: string, params: Record<string, string>): Promise<unknown> {
    const res = await doFetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(15_000),
    });
    const json: unknown = await res.json().catch(() => ({}));
    const err = oauthErrorSchema.safeParse(json);
    if (err.success && err.data.error) {
      throw new TikTokApiError(
        err.data.error,
        err.data.error_description ?? "Error de OAuth",
        err.data.log_id,
      );
    }
    if (!res.ok) throw new TikTokApiError("http_error", `HTTP ${res.status}`);
    return json;
  }

  function toTokens(json: unknown): TikTokTokens {
    const t = tokenSchema.parse(json);
    return {
      accessToken: t.access_token,
      refreshToken: t.refresh_token,
      expiresIn: t.expires_in,
      refreshExpiresIn: t.refresh_expires_in,
      openId: t.open_id,
      scope: t.scope,
    };
  }

  async function api<T>(url: string, init: RequestInit, schema: z.ZodType<T>): Promise<T> {
    const res = await doFetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    const json: unknown = await res.json().catch(() => ({}));
    const errPart = z.object({ error: apiErrorSchema }).safeParse(json);
    if (errPart.success && errPart.data.error.code !== "ok") {
      const e = errPart.data.error;
      throw new TikTokApiError(e.code, e.message || "Error de la API de TikTok", e.log_id);
    }
    if (!res.ok) throw new TikTokApiError("http_error", `HTTP ${res.status}`);
    return schema.parse(json);
  }

  return {
    mode: "live",
    getAuthorizeUrl(state) {
      const q = new URLSearchParams({
        client_key: cfg.clientKey,
        scope: cfg.scopes.join(","),
        response_type: "code",
        redirect_uri: cfg.redirectUri,
        state,
      });
      return `${AUTH_URL}?${q.toString()}`;
    },
    async exchangeCode(code) {
      return toTokens(
        await oauth("/oauth/token/", {
          client_key: cfg.clientKey,
          client_secret: cfg.clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: cfg.redirectUri,
        }),
      );
    },
    async refresh(refreshToken) {
      return toTokens(
        await oauth("/oauth/token/", {
          client_key: cfg.clientKey,
          client_secret: cfg.clientSecret,
          grant_type: "refresh_token",
          refresh_token: refreshToken,
        }),
      );
    },
    async revoke(accessToken) {
      await oauth("/oauth/revoke/", {
        client_key: cfg.clientKey,
        client_secret: cfg.clientSecret,
        token: accessToken,
      });
    },
    async getUser(accessToken) {
      const fields = ["open_id", "display_name", "avatar_url"];
      if (cfg.scopes.includes("user.info.profile")) fields.push("username");
      if (cfg.scopes.includes("user.info.stats")) fields.push("follower_count");
      const r = await api(
        `${API}/user/info/?fields=${fields.join(",")}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        userSchema,
      );
      const u = r.data.user;
      return {
        openId: u.open_id,
        displayName: u.display_name,
        username: u.username ?? null,
        followerCount: u.follower_count ?? null,
        avatarUrl: u.avatar_url ?? null,
      };
    },
    async queryVideos(accessToken, videoIds) {
      if (videoIds.length === 0) return [];
      const r = await api(
        `${API}/video/query/?fields=${VIDEO_FIELDS}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ filters: { video_ids: videoIds.slice(0, 20) } }),
        },
        videosSchema,
      );
      return r.data.videos.map((v): TikTokVideo => ({
        id: v.id,
        createTime: v.create_time,
        title: v.title,
        description: v.video_description,
        coverImageUrl: v.cover_image_url ?? null,
        shareUrl: v.share_url,
        viewCount: v.view_count,
        likeCount: v.like_count,
      }));
    },
  };
}
