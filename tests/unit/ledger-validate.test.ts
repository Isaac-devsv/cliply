import { describe, expect, it } from "vitest";
import { accountKey, accounts, validateAccountRef } from "@/lib/ledger/accounts";
import { LedgerValidationError } from "@/lib/ledger/errors";
import { normalizePostings } from "@/lib/ledger/validate";

const k = "test-key";
const ext = accounts.external();
const cash = accounts.advertiserCash("u1");
const escrow = accounts.campaignEscrow("c1");

describe("normalizePostings", () => {
  it("acepta entradas que suman cero y las ordena por clave", () => {
    const r = normalizePostings({
      idempotencyKey: k,
      postings: [
        { account: ext, amountCents: -1000 },
        { account: cash, amountCents: 1000 },
      ],
    });
    expect(r.map((e) => [e.key, e.amountCents])).toEqual([
      ["ADVERTISER_CASH:u1", 1000],
      ["EXTERNAL", -1000],
    ]);
  });

  it("acepta asientos de tres o más entradas", () => {
    const r = normalizePostings({
      idempotencyKey: k,
      postings: [
        { account: escrow, amountCents: -1000 },
        { account: accounts.clipperHolding("u2"), amountCents: 750 },
        { account: accounts.platformRevenue(), amountCents: 250 },
      ],
    });
    expect(r).toHaveLength(3);
    expect(r.reduce((s, e) => s + e.amountCents, 0)).toBe(0);
  });

  it("rechaza entradas que no suman cero", () => {
    expect(() =>
      normalizePostings({
        idempotencyKey: k,
        postings: [
          { account: ext, amountCents: -1000 },
          { account: cash, amountCents: 999 },
        ],
      }),
    ).toThrow(/no cuadran/);
  });

  it("rechaza montos no enteros (nada de float)", () => {
    expect(() =>
      normalizePostings({
        idempotencyKey: k,
        postings: [
          { account: ext, amountCents: -10.5 },
          { account: cash, amountCents: 10.5 },
        ],
      }),
    ).toThrow(LedgerValidationError);
  });

  it("rechaza NaN e Infinity", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        normalizePostings({
          idempotencyKey: k,
          postings: [
            { account: ext, amountCents: bad },
            { account: cash, amountCents: -bad },
          ],
        }),
      ).toThrow(LedgerValidationError);
    }
  });

  it("rechaza entradas de monto cero", () => {
    expect(() =>
      normalizePostings({
        idempotencyKey: k,
        postings: [
          { account: ext, amountCents: 0 },
          { account: cash, amountCents: 0 },
        ],
      }),
    ).toThrow(/monto 0/);
  });

  it("rechaza menos de dos entradas", () => {
    expect(() =>
      normalizePostings({ idempotencyKey: k, postings: [{ account: ext, amountCents: 0 }] }),
    ).toThrow(/al menos 2/);
  });

  it("rechaza montos fuera de rango de Int", () => {
    expect(() =>
      normalizePostings({
        idempotencyKey: k,
        postings: [
          { account: ext, amountCents: -3_000_000_000 },
          { account: cash, amountCents: 3_000_000_000 },
        ],
      }),
    ).toThrow(/fuera de rango/);
  });

  it("agrupa entradas repetidas de la misma cuenta", () => {
    const r = normalizePostings({
      idempotencyKey: k,
      postings: [
        { account: ext, amountCents: -600 },
        { account: ext, amountCents: -400 },
        { account: cash, amountCents: 1000 },
      ],
    });
    expect(r).toHaveLength(2);
    expect(r.find((e) => e.key === "EXTERNAL")?.amountCents).toBe(-1000);
  });

  it("rechaza asientos que se anulan dentro de una sola cuenta", () => {
    expect(() =>
      normalizePostings({
        idempotencyKey: k,
        postings: [
          { account: cash, amountCents: 500 },
          { account: cash, amountCents: -500 },
        ],
      }),
    ).toThrow(/al menos 2 cuentas/);
  });

  it("exige clave de idempotencia", () => {
    expect(() =>
      normalizePostings({
        idempotencyKey: "  ",
        postings: [
          { account: ext, amountCents: -1 },
          { account: cash, amountCents: 1 },
        ],
      }),
    ).toThrow(/idempotencia/);
  });
});

describe("cuentas", () => {
  it("genera claves legibles", () => {
    expect(accountKey(accounts.campaignEscrow("c9"))).toBe("CAMPAIGN_ESCROW:c9");
    expect(accountKey(accounts.platformRevenue())).toBe("PLATFORM_REVENUE");
  });

  it("las cuentas del sistema no llevan dueño", () => {
    expect(() => validateAccountRef({ type: "EXTERNAL", ownerId: "u1" })).toThrow(/sistema/);
  });

  it("las cuentas de usuario o campaña exigen dueño", () => {
    expect(() => validateAccountRef({ type: "CLIPPER_HOLDING" })).toThrow(/dueño/);
    expect(() => validateAccountRef({ type: "CAMPAIGN_ESCROW", ownerId: "" })).toThrow(/dueño/);
  });

  it("el ownerId no puede romper el formato de la clave", () => {
    expect(() => validateAccountRef({ type: "CLIPPER_HOLDING", ownerId: "a:b" })).toThrow();
  });
});
