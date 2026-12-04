import { describe, expect, it } from "vitest";
import { daysBetweenLocalDates, parseLocalDate, toLocalDateInput } from "@/lib/dates";

describe("fechas locales de El Salvador (UTC-6)", () => {
  it("convierte inicio y fin del día", () => {
    expect(parseLocalDate("2026-12-04")!.toISOString()).toBe("2026-12-04T06:00:00.000Z");
    expect(parseLocalDate("2026-12-04", true)!.toISOString()).toBe("2026-12-05T05:59:59.999Z");
  });
  it("rechaza fechas inválidas", () => {
    expect(parseLocalDate("2026-02-30")).toBeNull();
    expect(parseLocalDate("04/12/2026")).toBeNull();
    expect(parseLocalDate("")).toBeNull();
  });
  it("formatea un instante como la fecha local", () => {
    // 2026-12-05 03:00 UTC sigue siendo 4 de diciembre en El Salvador
    expect(toLocalDateInput(new Date("2026-12-05T03:00:00Z"))).toBe("2026-12-04");
  });
  it("cuenta días calendario", () => {
    expect(daysBetweenLocalDates("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetweenLocalDates("2026-12-04", "2026-12-04")).toBe(0);
  });
});
