import { describe, expect, it } from "vitest";
import { MAX_PROOF_BYTES, STORAGE_KEY_RE, mimeForKey, validateProof } from "@/lib/uploads";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(20).fill(0)]);

describe("validación de comprobantes", () => {
  it("detecta el tipo real por la firma", () => {
    expect(validateProof(bytes(0x25, 0x50, 0x44, 0x46))).toMatchObject({ ok: true, ext: "pdf" });
    expect(validateProof(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toMatchObject({
      ok: true,
      ext: "png",
    });
    expect(validateProof(bytes(0xff, 0xd8, 0xff))).toMatchObject({ ok: true, ext: "jpg" });
    const webp = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
    expect(validateProof(webp)).toMatchObject({ ok: true, ext: "webp" });
  });
  it("rechaza archivos disfrazados, vacíos o grandes", () => {
    expect(validateProof(new TextEncoder().encode("<html><script>")).ok).toBe(false);
    expect(
      validateProof(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20)).ok,
    ).toBe(false); // AVI
    expect(validateProof(new Uint8Array()).ok).toBe(false);
    const big = new Uint8Array(MAX_PROOF_BYTES + 1);
    big.set([0x25, 0x50, 0x44, 0x46]);
    expect(validateProof(big).ok).toBe(false);
  });
  it("las claves de almacenamiento no permiten salir de la carpeta", () => {
    expect(STORAGE_KEY_RE.test("proofs/0b7a2c8e-1111-4222-8333-944455556666.pdf")).toBe(true);
    expect(STORAGE_KEY_RE.test("proofs/../../.env")).toBe(false);
    expect(STORAGE_KEY_RE.test("../proofs/0b7a2c8e-1111-4222-8333-944455556666.pdf")).toBe(false);
    expect(mimeForKey("proofs/x.png")).toBe("image/png");
    expect(mimeForKey("proofs/x.exe")).toBeNull();
  });
});
