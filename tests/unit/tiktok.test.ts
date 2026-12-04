import { describe, expect, it, vi } from "vitest";
import { createLiveTikTokClient } from "@/lib/tiktok/live";
import { createMockTikTokClient, mockOpenId, mockUser, mockViews } from "@/lib/tiktok/mock";
import { TikTokApiError } from "@/lib/tiktok/types";
import {
  canonicalVideoUrl,
  isShortTikTokUrl,
  makeVideoId,
  parseTikTokVideoUrl,
  videoIdTimestamp,
} from "@/lib/tiktok/url";

describe("URLs de TikTok", () => {
  it("extrae usuario e id de un enlace completo", () => {
    expect(
      parseTikTokVideoUrl(
        "https://www.tiktok.com/@Clipero.SV/video/7300000000000000001?is_from_webapp=1",
      ),
    ).toEqual({ username: "clipero.sv", videoId: "7300000000000000001" });
    expect(parseTikTokVideoUrl("https://m.tiktok.com/@a/video/12345678")).not.toBeNull();
  });

  it("rechaza enlaces que no son videos o no son https", () => {
    for (const bad of [
      "http://www.tiktok.com/@a/video/7300000000000000001",
      "https://www.tiktok.com/@a",
      "https://evil.com/@a/video/7300000000000000001",
      "https://www.tiktok.com.evil.com/@a/video/7300000000000000001",
      "https://www.tiktok.com/@a/video/abc",
    ]) {
      expect(parseTikTokVideoUrl(bad)).toBeNull();
    }
  });

  it("detecta enlaces cortos", () => {
    expect(isShortTikTokUrl("https://vm.tiktok.com/ZM123/")).toBe(true);
    expect(isShortTikTokUrl("https://www.tiktok.com/@a/video/1")).toBe(false);
  });

  it("codifica y decodifica la fecha en el id", () => {
    const t = Math.floor(Date.now() / 1000) - 3600;
    const id = makeVideoId(t, 12345);
    expect(videoIdTimestamp(id)).toBe(t);
    expect(videoIdTimestamp("123")).toBeNull();
    expect(canonicalVideoUrl("a", id)).toBe(`https://www.tiktok.com/@a/video/${id}`);
  });
});

describe("cliente mock", () => {
  it("es determinista por usuario", () => {
    const openId = mockOpenId("user_1");
    expect(mockOpenId("user_1")).toBe(openId);
    expect(mockUser(openId)).toEqual(mockUser(openId));
    expect(mockUser(openId).followerCount).toBeGreaterThanOrEqual(800);
  });

  it("las vistas crecen con el tiempo y nunca bajan", () => {
    const created = Math.floor(Date.now() / 1000) - 3600;
    const id = makeVideoId(created, 99);
    let prev = -1;
    for (let h = 0; h <= 240; h += 6) {
      const v = mockViews(id, created, (created + h * 3600) * 1000).viewCount;
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(prev).toBeGreaterThan(0);
  });

  it("queryVideos exige un token mock válido", async () => {
    const client = createMockTikTokClient();
    await expect(client.queryVideos("real-token", ["1"])).rejects.toBeInstanceOf(TikTokApiError);
    const id = makeVideoId(Date.now() / 1000, 1);
    const [v] = await client.queryVideos(`mock:${mockOpenId("u")}`, [id]);
    expect(v!.id).toBe(id);
    expect(v!.shareUrl).toContain(id);
  });
});

describe("cliente live (fetch simulado)", () => {
  const cfg = {
    clientKey: "ck",
    clientSecret: "cs",
    redirectUri: "https://cliply.test/api/tiktok/callback",
    scopes: ["user.info.basic", "video.list"],
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  it("arma la URL de autorización con scopes separados por coma", () => {
    const url = new URL(createLiveTikTokClient(cfg).getAuthorizeUrl("st4te"));
    expect(url.origin + url.pathname).toBe("https://www.tiktok.com/v2/auth/authorize/");
    expect(url.searchParams.get("scope")).toBe("user.info.basic,video.list");
    expect(url.searchParams.get("state")).toBe("st4te");
    expect(url.searchParams.get("response_type")).toBe("code");
  });

  it("intercambia el código y convierte errores de OAuth", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          access_token: "at",
          refresh_token: "rt",
          expires_in: 86400,
          refresh_expires_in: 31536000,
          open_id: "oid",
          scope: "user.info.basic",
        }),
      )
      .mockResolvedValueOnce(
        json({ error: "invalid_grant", error_description: "bad", log_id: "L" }, 400),
      );
    const client = createLiveTikTokClient({ ...cfg, fetch: fetchMock });
    const tokens = await client.exchangeCode("code");
    expect(tokens).toMatchObject({ accessToken: "at", refreshToken: "rt", openId: "oid" });
    const [, init] = fetchMock.mock.calls[0]!;
    expect(String(init.body)).toContain("grant_type=authorization_code");
    await expect(client.exchangeCode("x")).rejects.toMatchObject({ code: "invalid_grant" });
  });

  it("solo pide username/seguidores si tiene esos scopes", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        json({ data: { user: { open_id: "o", display_name: "D" } }, error: { code: "ok" } }),
      );
    const user = await createLiveTikTokClient({ ...cfg, fetch: fetchMock }).getUser("at");
    expect(String(fetchMock.mock.calls[0]![0])).not.toContain("follower_count");
    expect(user).toMatchObject({ openId: "o", username: null, followerCount: null });
  });

  it("consulta videos con el token del clipero y propaga errores de la API", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          data: {
            videos: [{ id: "7300000000000000001", create_time: 1700000000, view_count: 42 }],
          },
          error: { code: "ok" },
        }),
      )
      .mockResolvedValueOnce(
        json({ data: {}, error: { code: "access_token_invalid", message: "expired" } }, 401),
      );
    const client = createLiveTikTokClient({ ...cfg, fetch: fetchMock });
    const [v] = await client.queryVideos("at", ["7300000000000000001"]);
    expect(v).toMatchObject({ id: "7300000000000000001", viewCount: 42, createTime: 1700000000 });
    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.headers.Authorization).toBe("Bearer at");
    expect(JSON.parse(init.body)).toEqual({ filters: { video_ids: ["7300000000000000001"] } });
    await expect(client.queryVideos("at", ["1"])).rejects.toMatchObject({
      code: "access_token_invalid",
    });
  });
});
