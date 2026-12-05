import { describe, expect, it } from "vitest";
import { LESSONS, getLesson } from "@/lib/academy/lessons";
import { identitySchema } from "@/lib/identity/schema";
import { IDENTITY_KEY_RE, validateIdentityImage } from "@/lib/uploads";

const NOW = new Date("2026-12-05T12:00:00Z");
const base = {
  fullName: "Isaac Cruz Pérez",
  docType: "DUI",
  docNumber: "123456784",
  birthDate: "2000-01-15",
};

describe("esquema de verificación de identidad", () => {
  it("acepta un DUI válido y lo normaliza", () => {
    const r = identitySchema(NOW).parse(base);
    expect(r.docNumber).toBe("12345678-4");
    expect(r.birthDate.toISOString()).toBe("2000-01-15T00:00:00.000Z");
  });
  it("rechaza DUI con dígito verificador incorrecto", () => {
    const r = identitySchema(NOW).safeParse({ ...base, docNumber: "12345678-5" });
    expect(r.success).toBe(false);
  });
  it("valida el formato del pasaporte", () => {
    expect(
      identitySchema(NOW).safeParse({ ...base, docType: "PASSPORT", docNumber: "a1234567" })
        .success,
    ).toBe(true);
    expect(
      identitySchema(NOW).safeParse({ ...base, docType: "PASSPORT", docNumber: "A1-2" }).success,
    ).toBe(false);
  });
  it("exige mayoría de edad (18 cumplidos)", () => {
    expect(identitySchema(NOW).safeParse({ ...base, birthDate: "2008-12-05" }).success).toBe(true);
    expect(identitySchema(NOW).safeParse({ ...base, birthDate: "2008-12-06" }).success).toBe(false);
  });
});

describe("fotos de identidad", () => {
  const png = new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...new Array(20).fill(0),
  ]);
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, ...new Array(20).fill(0)]);
  it("solo acepta imágenes", () => {
    expect(validateIdentityImage(png, "frente")).toMatchObject({ ok: true, ext: "png" });
    expect(validateIdentityImage(pdf, "frente").ok).toBe(false);
    expect(validateIdentityImage(new Uint8Array(), "frente").ok).toBe(false);
  });
  it("las claves no permiten salir de la carpeta ni confundirse con comprobantes", () => {
    expect(IDENTITY_KEY_RE.test("identity/0b7a2c8e-1111-4222-8333-944455556666.jpg")).toBe(true);
    expect(IDENTITY_KEY_RE.test("identity/0b7a2c8e-1111-4222-8333-944455556666.pdf")).toBe(false);
    expect(IDENTITY_KEY_RE.test("identity/../.env")).toBe(false);
    expect(IDENTITY_KEY_RE.test("proofs/0b7a2c8e-1111-4222-8333-944455556666.jpg")).toBe(false);
  });
});

describe("academia", () => {
  it("cada lección tiene slug único y contenido", () => {
    const slugs = LESSONS.map((l) => l.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const l of LESSONS) {
      expect(l.slug).toMatch(/^[a-z0-9-]+$/);
      expect(l.blocks.length).toBeGreaterThan(0);
      expect(l.minutes).toBeGreaterThan(0);
    }
  });
  it("getLesson encuentra por slug", () => {
    expect(getLesson("gancho")?.title).toContain("gancho");
    expect(getLesson("no-existe")).toBeNull();
  });
});
