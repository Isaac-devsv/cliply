import { describe, expect, it } from "vitest";
import { requiresManualReview } from "@/lib/access/options";
import { accessRequestSchema, normalizeHandle, parseBirthDate } from "@/lib/access/schema";
import { fiscalSchema, isValidDui } from "@/lib/advertiser/fiscal";
import { publicCampaignView } from "@/lib/campaigns/confidential";

const today = new Date("2026-12-04T12:00:00Z");

const clipper = {
  email: "Ana@Correo.com ",
  role: "CLIPPER",
  name: "Ana López",
  niches: ["Humor", "Gaming"],
  tiktokHandle: "https://www.tiktok.com/@ana.clips?lang=es",
  socials: { instagram: "@ana_ig" },
  birthDay: "15",
  birthMonth: "6",
  birthYear: "2000",
  birthCountry: "SV",
  acceptTerms: true,
};

const advertiser = {
  email: "marca@correo.com",
  role: "ADVERTISER",
  name: "Roberto",
  vertical: "BRAND",
  companyName: "Café Volcán",
  sector: "Alimentos y bebidas",
  acceptTerms: true,
};

describe("normalizeHandle", () => {
  it("acepta @, texto y enlaces de perfil", () => {
    expect(normalizeHandle("@ana.clips")).toBe("ana.clips");
    expect(normalizeHandle("ana_clips")).toBe("ana_clips");
    expect(normalizeHandle("https://www.tiktok.com/@ana.clips")).toBe("ana.clips");
    expect(normalizeHandle("instagram.com/ana_ig/")).toBe("ana_ig");
  });
  it("rechaza valores inválidos", () => {
    expect(normalizeHandle("")).toBeNull();
    expect(normalizeHandle("a")).toBeNull();
    expect(normalizeHandle("<script>")).toBeNull();
    expect(normalizeHandle("con espacio")).toBeNull();
  });
});

describe("parseBirthDate", () => {
  it("exige mayoría de edad y fechas reales", () => {
    expect(parseBirthDate(15, 6, 2000, today).ok).toBe(true);
    expect(parseBirthDate(5, 12, 2008, today)).toMatchObject({ ok: false });
    expect(parseBirthDate(4, 12, 2008, today).ok).toBe(true); // cumple 18 hoy
    expect(parseBirthDate(31, 2, 2000, today)).toMatchObject({
      ok: false,
      message: "Esa fecha no existe",
    });
    expect(parseBirthDate(0, 0, 0, today)).toMatchObject({ ok: false });
  });
});

describe("accessRequestSchema", () => {
  it("valida y normaliza un clipero", () => {
    const r = accessRequestSchema(today).parse(clipper);
    expect(r).toMatchObject({
      email: "ana@correo.com",
      role: "CLIPPER",
      tiktokHandle: "ana.clips",
    });
    if (r.role === "CLIPPER") {
      expect(r.socials).toEqual({ instagram: "ana_ig" });
      expect(r.birthDate.toISOString().slice(0, 10)).toBe("2000-06-15");
    }
  });

  it("rechaza menores, temas fuera de la lista y más de 5 temas", () => {
    const s = accessRequestSchema(today);
    expect(s.safeParse({ ...clipper, birthYear: "2010" }).success).toBe(false);
    expect(s.safeParse({ ...clipper, niches: ["Inventado"] }).success).toBe(false);
    expect(
      s.safeParse({
        ...clipper,
        niches: ["Humor", "Gaming", "Música", "Deportes", "Noticias", "Anime"],
      }).success,
    ).toBe(false);
    expect(s.safeParse({ ...clipper, tiktokHandle: "" }).success).toBe(false);
    expect(s.safeParse({ ...clipper, acceptTerms: false }).success).toBe(false);
  });

  it("valida un anunciante y no deja autoasignarse ADMIN", () => {
    const s = accessRequestSchema(today);
    expect(s.parse(advertiser)).toMatchObject({ role: "ADVERTISER", vertical: "BRAND" });
    expect(s.safeParse({ ...advertiser, vertical: undefined }).success).toBe(false);
    expect(s.safeParse({ ...advertiser, vertical: "SME" }).success).toBe(false);
    expect(s.safeParse({ ...advertiser, role: "ADMIN" }).success).toBe(false);
    expect(s.safeParse({ ...advertiser, companyName: "<b>x</b>" }).success).toBe(false);
  });

  it("Gobierno y Político pasan por revisión manual", () => {
    expect(requiresManualReview("GOVERNMENT")).toBe(true);
    expect(requiresManualReview("POLITICAL")).toBe(true);
    expect(requiresManualReview("BRAND")).toBe(false);
    expect(requiresManualReview(null)).toBe(false);
  });
});

describe("información fiscal", () => {
  const base = {
    country: "SV",
    department: "San Salvador",
    city: "San Salvador",
    street: "Colonia Escalón 123",
    email: "a@b.com",
    phone: "+503 7000-0000",
  };
  it("valida el DUI con su dígito verificador", () => {
    expect(isValidDui("00000000-0")).toBe(true);
    expect(isValidDui("04567890-1")).toBe(false);
    expect(isValidDui("1234")).toBe(false);
  });
  it("persona natural y empresa", () => {
    expect(
      fiscalSchema.safeParse({
        ...base,
        personType: "NATURAL",
        firstNames: "Ana",
        lastNames: "Pérez",
        docType: "DUI",
        docNumber: "00000000-0",
        docCountry: "SV",
      }).success,
    ).toBe(true);
    expect(
      fiscalSchema.safeParse({
        ...base,
        personType: "NATURAL",
        firstNames: "Ana",
        lastNames: "Pérez",
        docType: "DUI",
        docNumber: "12345678-0",
        docCountry: "SV",
      }).success,
    ).toBe(false);
    expect(
      fiscalSchema.safeParse({
        ...base,
        personType: "COMPANY",
        legalName: "Café Volcán, S.A. de C.V.",
        incorporationCountry: "SV",
        taxIdType: "NIT",
        taxIdNumber: "0614-010190-101-1",
        repName: "Roberto Martínez",
        repDocType: "PASSPORT",
        repDocNumber: "A1234567",
        repPosition: "Gerente",
      }).success,
    ).toBe(true);
    expect(fiscalSchema.safeParse({ ...base }).success).toBe(false);
  });
});

describe("publicCampaignView", () => {
  const c = {
    title: "Café Volcán: lanzamiento",
    objective: "Vender el café nuevo",
    confidential: false,
    publicTitle: null,
    publicBrief: null,
  };
  it("muestra el título real si no es confidencial", () => {
    expect(publicCampaignView(c)).toEqual({ title: c.title, summary: c.objective });
  });
  it("oculta título y objetivo si es confidencial", () => {
    const v = publicCampaignView({
      ...c,
      confidential: true,
      publicTitle: "Bebida nueva",
      publicBrief: "Clips de humor para jóvenes",
    });
    expect(v).toEqual({ title: "Bebida nueva", summary: "Clips de humor para jóvenes" });
    expect(JSON.stringify(v)).not.toContain("Volcán");
  });
});
