import { describe, expect, it } from "vitest";
import { calculateEarning } from "@/lib/earnings/calc";
import { FRAUD_THRESHOLD, scoreFraud, type FraudSignals } from "@/lib/earnings/fraud";
import { maskPayoutDetails, payoutDetailsSchema } from "@/lib/payouts/schema";

const base = {
  snapshotViews: 0,
  accountedViews: 0,
  accountedGrossCents: 0,
  cpmCents: 300,
  perClipCapCents: 10_000,
  clipperShareBps: 7_500,
  escrowCents: 50_000,
};

describe("calculateEarning", () => {
  it("paga vistas nuevas al CPM y reparte 75/25", () => {
    const r = calculateEarning({ ...base, snapshotViews: 10_000 });
    expect(r).toEqual({
      newViews: 10_000,
      grossCents: 3_000,
      clipperCents: 2_250,
      platformCents: 750,
      limitedBy: null,
    });
  });

  it("nunca da vistas ni montos negativos si el contador baja", () => {
    const r = calculateEarning({
      ...base,
      snapshotViews: 900,
      accountedViews: 1_000,
      accountedGrossCents: 300,
    });
    expect(r.newViews).toBe(0);
    expect(r.grossCents).toBe(0);
  });

  it("es acumulativo: el redondeo no pierde centavos entre periodos", () => {
    // 333 vistas a $3 CPM = 99.9 → 99 ¢; luego 666 vistas en total = 199.8 → 199 ¢ (100 ¢ más).
    const first = calculateEarning({ ...base, snapshotViews: 333 });
    expect(first.grossCents).toBe(99);
    const second = calculateEarning({
      ...base,
      snapshotViews: 666,
      accountedViews: 333,
      accountedGrossCents: first.grossCents,
    });
    expect(second.grossCents).toBe(100);
  });

  it("respeta el tope por clip y el saldo del escrow", () => {
    const capped = calculateEarning({
      ...base,
      snapshotViews: 10_000_000,
      accountedGrossCents: 9_500,
    });
    expect(capped).toMatchObject({ grossCents: 500, limitedBy: "cap" });
    const drained = calculateEarning({ ...base, snapshotViews: 10_000_000, escrowCents: 120 });
    expect(drained).toMatchObject({
      grossCents: 120,
      limitedBy: "escrow",
      clipperCents: 90,
      platformCents: 30,
    });
    expect(calculateEarning({ ...base, snapshotViews: 5_000, escrowCents: 0 }).grossCents).toBe(0);
  });
});

describe("scoreFraud", () => {
  const clean: FraudSignals = {
    newViews: 2_000,
    periodHours: 6,
    clipperAvgViewsPerHour: 300,
    accountAgeDays: 200,
    followerCount: 5_000,
    totalViews: 10_000,
    totalLikes: 600,
    sameVideoOtherUsers: 0,
    sameVideoOtherCampaigns: 0,
  };

  it("un clip normal tiene puntaje bajo", () => {
    expect(scoreFraud(clean)).toEqual({ score: 0, reasons: [] });
  });

  it("suma señales y supera el umbral con varias a la vez", () => {
    const r = scoreFraud({
      ...clean,
      newViews: 60_000,
      totalViews: 60_000,
      totalLikes: 30,
      followerCount: 100,
      accountAgeDays: 3,
    });
    expect(r.score).toBeGreaterThanOrEqual(FRAUD_THRESHOLD);
    expect(r.reasons.length).toBeGreaterThanOrEqual(3);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it("el mismo video de otro usuario basta para retener", () => {
    expect(
      scoreFraud({ ...clean, sameVideoOtherUsers: 1, accountAgeDays: 10 }).score,
    ).toBeGreaterThanOrEqual(FRAUD_THRESHOLD);
  });

  it("no evalúa el crecimiento sin historial del clipero", () => {
    expect(scoreFraud({ ...clean, clipperAvgViewsPerHour: null, newViews: 900_000 }).score).toBe(0);
  });
});

describe("datos de pago", () => {
  it("normaliza y enmascara cuentas y celulares", () => {
    const bank = payoutDetailsSchema.parse({
      method: "BANK_TRANSFER",
      bankName: "Banco Agrícola",
      accountHolder: "Ana Pérez",
      accountType: "AHORRO",
      accountNumber: "0012-3456 7890",
    });
    expect(bank).toMatchObject({ accountNumber: "001234567890" });
    expect(maskPayoutDetails(bank)).toBe("Banco Agrícola · Ahorro ••••7890");

    const wallet = payoutDetailsSchema.parse({
      method: "MOBILE_WALLET",
      provider: "Tigo Money",
      accountHolder: "Ana Pérez",
      phone: "+503 7123-4567",
    });
    expect(wallet).toMatchObject({ phone: "71234567" });
  });

  it("rechaza datos inválidos", () => {
    expect(
      payoutDetailsSchema.safeParse({
        method: "MOBILE_WALLET",
        provider: "X1",
        accountHolder: "Ana",
        phone: "2222-0000",
      }).success,
    ).toBe(false);
    expect(
      payoutDetailsSchema.safeParse({
        method: "BANK_TRANSFER",
        bankName: "B",
        accountHolder: "Ana",
        accountType: "AHORRO",
        accountNumber: "12ab",
      }).success,
    ).toBe(false);
  });
});
