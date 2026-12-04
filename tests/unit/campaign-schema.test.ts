import { describe, expect, it } from "vitest";
import { campaignInputSchema, normalizeHashtag, splitHashtags } from "@/lib/campaigns/schema";

const TODAY = "2026-12-04";

export function validValues(overrides: Record<string, unknown> = {}) {
  return {
    title: "Clips del podcast",
    objective: "Llevar más oyentes al podcast",
    description: "Podcast semanal de negocios y emprendimiento en El Salvador.",
    vertical: "PODCASTER",
    rules: "",
    sourceAssets: ["https://drive.google.com/abc"],
    hashtags: ["#Podcast", "cliply", "#podcast"],
    budgetCents: 50_000,
    cpmCents: 300,
    perClipCapCents: 10_000,
    minFollowers: 0,
    startDate: "2026-12-04",
    endDate: "2027-01-03",
    notPoliticalDeclaration: true,
    aiBrief: null,
    ...overrides,
  };
}

const errorPaths = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => String(i.path[0]));

describe("hashtags", () => {
  it("normaliza a minúsculas con #", () => {
    expect(normalizeHashtag(" ##Cliply ")).toBe("#cliply");
    expect(splitHashtags("#A, b  #a  c")).toEqual(["#a", "#b", "#c"]);
    expect(splitHashtags(" , # ")).toEqual([]);
  });
});

describe("campaignInputSchema", () => {
  it("acepta una campaña válida y deduplica hashtags", () => {
    const r = campaignInputSchema("submit", TODAY).safeParse(validValues());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.hashtags).toEqual(["#podcast", "#cliply"]);
  });

  it("exige la declaración no política solo al enviar a fondeo", () => {
    const v = validValues({ notPoliticalDeclaration: false });
    expect(campaignInputSchema("draft", TODAY).safeParse(v).success).toBe(true);
    expect(errorPaths(campaignInputSchema("submit", TODAY).safeParse(v))).toContain(
      "notPoliticalDeclaration",
    );
  });

  it("rechaza montos que no son centavos enteros o fuera de rango", () => {
    const s = campaignInputSchema("draft", TODAY);
    expect(errorPaths(s.safeParse(validValues({ budgetCents: 100.5 })))).toContain("budgetCents");
    expect(errorPaths(s.safeParse(validValues({ budgetCents: 100 })))).toContain("budgetCents");
    expect(errorPaths(s.safeParse(validValues({ cpmCents: Number.NaN })))).toContain("cpmCents");
    expect(errorPaths(s.safeParse(validValues({ cpmCents: 10 })))).toContain("cpmCents");
  });

  it("valida el tope por clip contra presupuesto y CPM", () => {
    const s = campaignInputSchema("draft", TODAY);
    expect(errorPaths(s.safeParse(validValues({ perClipCapCents: 60_000 })))).toContain(
      "perClipCapCents",
    );
    expect(errorPaths(s.safeParse(validValues({ perClipCapCents: 200 })))).toContain(
      "perClipCapCents",
    );
  });

  it("valida fechas: no en el pasado, cierre posterior y máximo 90 días", () => {
    const s = campaignInputSchema("draft", TODAY);
    expect(errorPaths(s.safeParse(validValues({ startDate: "2026-12-03" })))).toContain(
      "startDate",
    );
    expect(
      errorPaths(s.safeParse(validValues({ endDate: "2026-12-01", startDate: "2026-12-05" }))),
    ).toContain("endDate");
    expect(errorPaths(s.safeParse(validValues({ endDate: "2027-03-04" })))).toContain("endDate");
    expect(s.safeParse(validValues({ endDate: "2027-03-03" })).success).toBe(true); // 90 días exactos
    expect(errorPaths(s.safeParse(validValues({ startDate: "2026-02-31" })))).toContain(
      "startDate",
    );
  });

  it("solo acepta enlaces https y exige al menos uno", () => {
    const s = campaignInputSchema("draft", TODAY);
    expect(errorPaths(s.safeParse(validValues({ sourceAssets: [] })))).toContain("sourceAssets");
    expect(errorPaths(s.safeParse(validValues({ sourceAssets: ["http://x.com/a"] })))).toContain(
      "sourceAssets",
    );
    expect(
      errorPaths(s.safeParse(validValues({ sourceAssets: ["javascript:alert(1)"] }))),
    ).toContain("sourceAssets");
  });

  it("rechaza hashtags con caracteres inválidos y verticales desconocidas", () => {
    const s = campaignInputSchema("draft", TODAY);
    expect(errorPaths(s.safeParse(validValues({ hashtags: ["#hola-mundo"] })))).toContain(
      "hashtags",
    );
    expect(errorPaths(s.safeParse(validValues({ vertical: "POLITICS" })))).toContain("vertical");
  });
});
