import { describe, expect, it } from "vitest";
import { homeFor, requiredRoleForPath, resolveActiveRole, safeCallbackUrl } from "@/lib/auth/roles";

describe("roles", () => {
  it("usa el rol de la cookie solo si el usuario lo tiene", () => {
    expect(resolveActiveRole(["ADVERTISER", "CLIPPER"], "CLIPPER")).toBe("CLIPPER");
    expect(resolveActiveRole(["ADVERTISER"], "ADMIN")).toBe("ADVERTISER");
    expect(resolveActiveRole(["CLIPPER"], "basura")).toBe("CLIPPER");
    expect(resolveActiveRole(["CLIPPER", "ADVERTISER"], null)).toBe("ADVERTISER");
    expect(resolveActiveRole([], "CLIPPER")).toBeNull();
  });

  it("asigna roles requeridos por prefijo de ruta", () => {
    expect(requiredRoleForPath("/admin")).toBe("ADMIN");
    expect(requiredRoleForPath("/admin/ledger")).toBe("ADMIN");
    expect(requiredRoleForPath("/clipero/billetera")).toBe("CLIPPER");
    expect(requiredRoleForPath("/anunciante")).toBe("ADVERTISER");
    expect(requiredRoleForPath("/administrar")).toBeNull();
    expect(requiredRoleForPath("/")).toBeNull();
    expect(requiredRoleForPath("/campanas")).toBeNull();
  });

  it("manda a onboarding si no hay roles", () => {
    expect(homeFor([])).toBe("/onboarding");
    expect(homeFor(["CLIPPER"])).toBe("/clipero");
    expect(homeFor(["ADVERTISER", "CLIPPER"], "CLIPPER")).toBe("/clipero");
  });

  it("solo permite callbacks internos", () => {
    expect(safeCallbackUrl("/clipero")).toBe("/clipero");
    expect(safeCallbackUrl("https://malo.com")).toBe("/");
    expect(safeCallbackUrl("//malo.com")).toBe("/");
    expect(safeCallbackUrl("/\\malo.com")).toBe("/");
    expect(safeCallbackUrl(undefined, "/x")).toBe("/x");
  });
});
