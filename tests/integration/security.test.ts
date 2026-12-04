import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { safeVideoHref } from "@/lib/tiktok/url";
import { limit, pruneRateLimits } from "@/server/rate-limit";

beforeEach(async () => {
  await db.rateLimitBucket.deleteMany();
});
afterAll(() => db.$disconnect());

describe("límite de frecuencia persistente", () => {
  it("bloquea al pasar el máximo y reinicia la ventana", async () => {
    const t0 = new Date("2026-12-04T12:00:00Z");
    const at = (ms: number) => new Date(t0.getTime() + ms);
    expect(await limit("k", 2, 60_000, db, at(0))).toBe(true);
    expect(await limit("k", 2, 60_000, db, at(1_000))).toBe(true);
    expect(await limit("k", 2, 60_000, db, at(2_000))).toBe(false);
    expect(await limit("otra", 2, 60_000, db, at(2_000))).toBe(true);
    expect(await limit("k", 2, 60_000, db, at(61_000))).toBe(true);
  });

  it("es atómico con intentos simultáneos", async () => {
    const now = new Date();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => limit("par", 3, 60_000, db, now)),
    );
    expect(results.filter(Boolean)).toHaveLength(3);
  });

  it("limpia ventanas viejas", async () => {
    await limit("vieja", 1, 1000, db, new Date("2026-01-01T00:00:00Z"));
    await limit("nueva", 1, 1000, db, new Date("2026-12-04T00:00:00Z"));
    expect(await pruneRateLimits(new Date("2026-12-04T01:00:00Z"))).toBe(1);
  });
});

describe("safeVideoHref", () => {
  it("solo permite https de TikTok", () => {
    expect(safeVideoHref("https://www.tiktok.com/@a/video/1")).toBe(
      "https://www.tiktok.com/@a/video/1",
    );
    expect(safeVideoHref("javascript:alert(1)")).toBeUndefined();
    expect(safeVideoHref("http://www.tiktok.com/@a/video/1")).toBeUndefined();
    expect(safeVideoHref("https://tiktok.com.evil.com/x")).toBeUndefined();
    expect(safeVideoHref("no es url")).toBeUndefined();
  });
});
