import { describe, expect, it } from "vitest";
import {
  advertiserCanStart,
  clipperCanMessage,
  MESSAGE_MAX_LENGTH,
  messagePreview,
  normalizeMessageBody,
} from "@/lib/messages/rules";

describe("clipperCanMessage", () => {
  it("permite escribir en campañas abiertas visibles", () => {
    for (const s of ["ACTIVE", "PAUSED", "COMPLETED"] as const) {
      expect(
        clipperCanMessage({ campaignStatus: s, confidential: false, applicationStatus: null }),
      ).toBe(true);
    }
  });
  it("no permite escribir en borradores o canceladas", () => {
    for (const s of ["DRAFT", "PENDING_FUNDING", "CANCELLED"] as const) {
      expect(
        clipperCanMessage({ campaignStatus: s, confidential: false, applicationStatus: null }),
      ).toBe(false);
    }
  });
  it("en confidenciales exige postulación pendiente o aprobada", () => {
    const base = { campaignStatus: "ACTIVE" as const, confidential: true };
    expect(clipperCanMessage({ ...base, applicationStatus: null })).toBe(false);
    expect(clipperCanMessage({ ...base, applicationStatus: "PENDING" })).toBe(true);
    expect(clipperCanMessage({ ...base, applicationStatus: "APPROVED" })).toBe(true);
    expect(clipperCanMessage({ ...base, applicationStatus: "REJECTED" })).toBe(false);
  });
});

describe("advertiserCanStart", () => {
  it("requiere clips o postulación", () => {
    expect(advertiserCanStart({ hasSubmission: false, hasApplication: false })).toBe(false);
    expect(advertiserCanStart({ hasSubmission: true, hasApplication: false })).toBe(true);
    expect(advertiserCanStart({ hasSubmission: false, hasApplication: true })).toBe(true);
  });
});

describe("normalizeMessageBody", () => {
  it("recorta, quita control y bidi, y junta líneas vacías", () => {
    expect(normalizeMessageBody("  hola\u0007 ‮mundo\r\n\r\n\r\n\r\nchao  ")).toBe(
      "hola mundo\n\nchao",
    );
  });
  it("rechaza vacíos y demasiado largos", () => {
    expect(normalizeMessageBody("   \n\t ")).toBeNull();
    expect(normalizeMessageBody("a".repeat(MESSAGE_MAX_LENGTH + 1))).toBeNull();
    expect(normalizeMessageBody("a".repeat(MESSAGE_MAX_LENGTH))).toHaveLength(MESSAGE_MAX_LENGTH);
  });
});

describe("messagePreview", () => {
  it("deja una línea y corta con elipsis", () => {
    expect(messagePreview("hola\n\nque tal")).toBe("hola que tal");
    const p = messagePreview("x".repeat(200), 10);
    expect(p).toHaveLength(10);
    expect(p.endsWith("…")).toBe(true);
  });
});
