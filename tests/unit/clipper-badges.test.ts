import { describe, expect, it } from "vitest";
import { badgesFor, tierFor } from "@/lib/clippers/badges";

describe("tierFor", () => {
  it("sube de rango con las vistas verificadas", () => {
    expect(tierFor(0).key).toBe("NEW");
    expect(tierFor(9_999).key).toBe("NEW");
    expect(tierFor(10_000).key).toBe("RISING");
    expect(tierFor(250_000).key).toBe("PRO");
    expect(tierFor(1_000_000).key).toBe("ELITE");
    expect(tierFor(50_000_000).key).toBe("LEGEND");
  });
  it("calcula el progreso hacia el siguiente rango", () => {
    const t = tierFor(55_000);
    expect(t.next?.key).toBe("PRO");
    expect(t.progress).toBeCloseTo(0.5);
    expect(tierFor(20_000_000)).toMatchObject({ next: null, progress: 1 });
  });
});

describe("badgesFor", () => {
  const base = {
    approvedClips: 0,
    verifiedViews: 0,
    campaigns: 0,
    tiktokConnected: false,
    rank: null,
    followers: 0,
  };
  const earned = (s: typeof base | Record<string, unknown>) =>
    badgesFor({ ...base, ...s })
      .filter((b) => b.earned)
      .map((b) => b.key);

  it("un clipero nuevo no tiene insignias", () => {
    expect(earned({})).toEqual([]);
  });
  it("otorga insignias según datos verificados", () => {
    expect(
      earned({
        approvedClips: 12,
        verifiedViews: 150_000,
        campaigns: 3,
        tiktokConnected: true,
        rank: 7,
        followers: 10,
      }),
    ).toEqual([
      "tiktok",
      "first-clip",
      "clips-10",
      "views-10k",
      "views-100k",
      "multi-campaign",
      "top-10",
      "community",
    ]);
  });
  it("el puesto 11 no es Top 10", () => {
    expect(earned({ rank: 11 })).not.toContain("top-10");
  });
});
