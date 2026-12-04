import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/crypto";

const key = randomBytes(32).toString("base64");

describe("crypto AES-256-GCM", () => {
  it("cifra y descifra", () => {
    const enc = encrypt("token-secreto-123", key);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(enc).not.toContain("token-secreto-123");
    expect(decrypt(enc, key)).toBe("token-secreto-123");
  });

  it("usa IV aleatorio (mismo texto, distinto resultado)", () => {
    expect(encrypt("a", key)).not.toBe(encrypt("a", key));
  });

  it("detecta manipulación", () => {
    const enc = encrypt("hola", key);
    const parts = enc.split(":");
    const data = Buffer.from(parts[3]!, "base64");
    data[0] = data[0]! ^ 0xff;
    parts[3] = data.toString("base64");
    expect(() => decrypt(parts.join(":"), key)).toThrow();
  });

  it("falla con otra clave", () => {
    const enc = encrypt("hola", key);
    expect(() => decrypt(enc, randomBytes(32).toString("base64"))).toThrow();
  });

  it("valida la clave", () => {
    expect(() => encrypt("x", "")).toThrow(/ENCRYPTION_KEY/);
    expect(() => encrypt("x", Buffer.from("corta").toString("base64"))).toThrow(/32 bytes/);
  });
});
