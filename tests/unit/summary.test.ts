import { describe, expect, it, vi } from "vitest";
import { buildTemplateSummary, summarizeCampaign, type SummaryInput } from "@/lib/ai/summary";

const base: SummaryInput = {
  title: "Clips del podcast",
  objective: "Más oyentes",
  status: "ACTIVE",
  daysElapsed: 5,
  daysRemaining: 10,
  budgetCents: 50_000,
  spentCents: 6_294,
  escrowCents: 43_706,
  paidViews: 25_176,
  cpmCents: 250,
  effectiveCpmCents: 250,
  clips: { approved: 1, pending: 0, rejected: 1 },
  topClips: [{ username: "ana", views: 25_176 }],
  dailyViews: Array.from({ length: 14 }, (_, i) => ({
    day: `2026-11-${10 + i}`,
    views: i < 7 ? 100 : 200,
  })),
};

describe("buildTemplateSummary", () => {
  it("usa las cifras reales y recomienda atraer más clips", () => {
    const s = buildTemplateSummary(base);
    expect(s.headline).toContain("25,176");
    expect(s.headline).toContain("13 %");
    expect(s.highlights.join(" ")).toContain("+100 %");
    expect(s.recommendations[0]).toMatch(/más cliperos/);
  });

  it("explica que aún no hay vistas cuando no hay clips aprobados", () => {
    const s = buildTemplateSummary({
      ...base,
      paidViews: 0,
      spentCents: 0,
      effectiveCpmCents: null,
      topClips: [],
      clips: { approved: 0, pending: 2, rejected: 0 },
    });
    expect(s.headline).toMatch(/aún no tiene clips aprobados/);
  });
});

describe("summarizeCampaign", () => {
  const now = new Date("2026-12-04T12:00:00Z");

  it("usa la IA cuando responde algo válido", async () => {
    const model = vi.fn().mockResolvedValue({
      headline: "Va muy bien",
      highlights: ["Punto 1", "Punto 2"],
      recommendations: ["Haz X"],
    });
    const s = await summarizeCampaign(base, model, { now });
    expect(s.source).toBe("ai");
    expect(s.generatedAt).toBe(now.toISOString());
  });

  it("cae a la plantilla si la IA falla o devuelve listas vacías", async () => {
    const onError = vi.fn();
    const failing = vi.fn().mockRejectedValue(new Error("boom"));
    expect((await summarizeCampaign(base, failing, { now, onError })).source).toBe("template");
    expect(onError).toHaveBeenCalledOnce();
    const empty = vi
      .fn()
      .mockResolvedValue({ headline: "Ok", highlights: [], recommendations: [] });
    expect((await summarizeCampaign(base, empty, { now })).source).toBe("template");
    expect((await summarizeCampaign(base, null, { now })).source).toBe("template");
  });
});
