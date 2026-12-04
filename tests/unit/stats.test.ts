import { describe, expect, it } from "vitest";
import { initials } from "@/lib/account/initials";
import { dailyViews, svDayKey } from "@/lib/stats/daily";

const at = (iso: string) => new Date(iso);

describe("svDayKey", () => {
  it("usa la hora de El Salvador (UTC−6)", () => {
    expect(svDayKey(at("2026-12-05T05:59:00Z"))).toBe("2026-12-04");
    expect(svDayKey(at("2026-12-05T06:00:00Z"))).toBe("2026-12-05");
  });
});

describe("dailyViews", () => {
  const now = at("2026-12-05T18:00:00Z");

  it("convierte vistas acumuladas en vistas nuevas por día", () => {
    const r = dailyViews(
      [
        { submissionId: "a", viewCount: 100, capturedAt: at("2026-12-03T18:00:00Z") },
        { submissionId: "a", viewCount: 250, capturedAt: at("2026-12-04T18:00:00Z") },
        { submissionId: "a", viewCount: 300, capturedAt: at("2026-12-05T12:00:00Z") },
        { submissionId: "b", viewCount: 40, capturedAt: at("2026-12-05T12:00:00Z") },
      ],
      3,
      now,
    );
    expect(r).toEqual([
      { day: "2026-12-03", views: 100 },
      { day: "2026-12-04", views: 150 },
      { day: "2026-12-05", views: 90 },
    ]);
  });

  it("no cuenta lo anterior a la ventana y nunca resta si un snapshot baja", () => {
    const r = dailyViews(
      [
        { submissionId: "a", viewCount: 1000, capturedAt: at("2026-11-01T18:00:00Z") },
        { submissionId: "a", viewCount: 900, capturedAt: at("2026-12-04T18:00:00Z") },
        { submissionId: "a", viewCount: 1200, capturedAt: at("2026-12-05T18:00:00Z") },
      ],
      2,
      now,
    );
    expect(r).toEqual([
      { day: "2026-12-04", views: 0 },
      { day: "2026-12-05", views: 200 },
    ]);
  });
});

describe("initials", () => {
  it("toma nombre o correo", () => {
    expect(initials("Ana Pérez", "x@y.z")).toBe("AP");
    expect(initials(null, "chacexee@gmail.com")).toBe("CG");
    expect(initials("  ", "a@b.c")).toBe("AB");
  });
});
