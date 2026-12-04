import { describe, expect, it } from "vitest";
import { campaignReference, canTransition, isEditable } from "@/lib/campaigns/status";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";

describe("estados de campaña", () => {
  it("solo permite transiciones válidas", () => {
    expect(canTransition("DRAFT", "PENDING_FUNDING")).toBe(true);
    expect(canTransition("PENDING_FUNDING", "ACTIVE")).toBe(true);
    expect(canTransition("DRAFT", "ACTIVE")).toBe(false);
    expect(canTransition("ACTIVE", "DRAFT")).toBe(false);
    expect(canTransition("CANCELLED", "ACTIVE")).toBe(false);
    expect(canTransition("COMPLETED", "PAUSED")).toBe(false);
  });
  it("solo se edita sin dinero ni comprobante en revisión", () => {
    expect(isEditable("DRAFT", false)).toBe(true);
    expect(isEditable("PENDING_FUNDING", true)).toBe(false);
    expect(isEditable("ACTIVE", false)).toBe(false);
  });
  it("la referencia de transferencia es estable y legible", () => {
    expect(campaignReference("cmabcdefgh12345678")).toBe("CLP-12345678");
  });
});

describe("rateLimit", () => {
  it("bloquea al superar el límite y libera al pasar la ventana", () => {
    resetRateLimits();
    expect(rateLimit("k", 2, 1000, 0)).toBe(true);
    expect(rateLimit("k", 2, 1000, 10)).toBe(true);
    expect(rateLimit("k", 2, 1000, 20)).toBe(false);
    expect(rateLimit("k", 2, 1000, 1500)).toBe(true);
  });
});
