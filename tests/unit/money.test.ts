import { describe, expect, it } from "vitest";
import { applyBps, formatUSD, parseUSDToCents } from "@/lib/money";

describe("money", () => {
  it("formatea centavos como USD es-SV", () => {
    expect(formatUSD(1999)).toMatch(/19\.99/);
    expect(formatUSD(1999)).toMatch(/\$/);
    expect(formatUSD(0)).toMatch(/0\.00/);
    expect(formatUSD(150000)).toMatch(/1,500\.00/);
  });

  it("rechaza montos que no son centavos enteros", () => {
    expect(() => formatUSD(10.5)).toThrow(TypeError);
    expect(() => formatUSD(Number.NaN)).toThrow(TypeError);
  });

  it("convierte texto a centavos sin errores de float", () => {
    expect(parseUSDToCents("19.99")).toBe(1999);
    expect(parseUSDToCents("0.1")).toBe(10);
    expect(parseUSDToCents("20")).toBe(2000);
    expect(parseUSDToCents("1,250.5")).toBe(125050);
    expect(parseUSDToCents("$3.07")).toBe(307);
    expect(parseUSDToCents("US$3.07")).toBe(307);
  });

  it("devuelve null para entradas inválidas", () => {
    expect(parseUSDToCents("")).toBeNull();
    expect(parseUSDToCents("abc")).toBeNull();
    expect(parseUSDToCents("1.999")).toBeNull();
    expect(parseUSDToCents("-5")).toBeNull();
  });

  it("aplica bps redondeando hacia abajo", () => {
    expect(applyBps(200, 7500)).toBe(150);
    expect(applyBps(333, 7500)).toBe(249); // 249.75 → 249
    expect(applyBps(100, 0)).toBe(0);
    expect(applyBps(100, 10_000)).toBe(100);
    expect(() => applyBps(100, 10_001)).toThrow(RangeError);
    expect(() => applyBps(100, 1.5)).toThrow(RangeError);
  });
});
