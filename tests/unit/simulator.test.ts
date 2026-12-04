import { describe, expect, it } from "vitest";
import { estimateReach } from "@/lib/simulator";

describe("estimateReach", () => {
  it("calcula vistas pagadas con aritmética entera", () => {
    // US$250 a US$2 CPM = 125,000 vistas
    const r = estimateReach(25_000, 200);
    expect(r.paidViews).toBe(125_000);
    expect(r.reachLow).toBe(125_000);
    expect(r.reachHigh).toBe(162_500);
    expect(r.clipperPoolCents).toBe(18_750);
    expect(r.clipperCpmCents).toBe(150);
  });

  it("estima el rango de clips", () => {
    const r = estimateReach(25_000, 200);
    expect(r.clipsLow).toBe(13); // 125k / 10k
    expect(r.clipsHigh).toBe(63); // 125k / 2k
  });

  it("redondea vistas hacia abajo", () => {
    expect(estimateReach(100, 300).paidViews).toBe(333);
  });

  it("presupuesto cero no da clips", () => {
    const r = estimateReach(0, 200);
    expect(r.paidViews).toBe(0);
    expect(r.clipsLow).toBe(0);
    expect(r.clipsHigh).toBe(0);
  });

  it("valida entradas", () => {
    expect(() => estimateReach(100, 0)).toThrow(RangeError);
    expect(() => estimateReach(-1, 100)).toThrow(RangeError);
    expect(() => estimateReach(10.5, 100)).toThrow(RangeError);
  });
});
