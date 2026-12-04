import { describe, expect, it } from "vitest";
import { onboardingSchema } from "@/lib/validation/auth";

describe("onboardingSchema", () => {
  it("acepta un clipero solo con nombre", () => {
    expect(onboardingSchema.safeParse({ name: "Ana", roles: ["CLIPPER"] }).success).toBe(true);
  });

  it("exige empresa y vertical al anunciante", () => {
    const r = onboardingSchema.safeParse({ name: "Ana", roles: ["ADVERTISER"] });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path[0]);
    expect(paths).toContain("companyName");
    expect(paths).toContain("vertical");
  });

  it("acepta anunciante completo", () => {
    const r = onboardingSchema.safeParse({
      name: "Luis",
      roles: ["ADVERTISER", "CLIPPER"],
      companyName: "Podcast Cuscatleco",
      vertical: "PODCASTER",
    });
    expect(r.success).toBe(true);
  });

  it("nunca permite autoasignarse ADMIN", () => {
    expect(onboardingSchema.safeParse({ name: "Eva", roles: ["ADMIN"] }).success).toBe(false);
  });

  it("exige al menos un rol", () => {
    expect(onboardingSchema.safeParse({ name: "Eva", roles: [] }).success).toBe(false);
  });
});
