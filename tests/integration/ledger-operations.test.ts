import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  InsufficientFundsError,
  LedgerValidationError,
  accounts,
  getBalance,
  getTrialBalance,
  markPayoutPaid,
  recordDeposit,
  recordEarning,
  refundCampaignEscrow,
  rejectPayout,
  releaseEarning,
  requestPayout,
  voidEarning,
} from "@/lib/ledger";
import { resetLedger } from "./helpers";

beforeEach(resetLedger);
afterAll(() => db.$disconnect());

const ADV = "adv_1";
const CMP = "cmp_1";
const CLIP = "clip_1";

async function balances() {
  const [cash, escrow, holding, available, pending, revenue, external] = await Promise.all([
    getBalance(accounts.advertiserCash(ADV)),
    getBalance(accounts.campaignEscrow(CMP)),
    getBalance(accounts.clipperHolding(CLIP)),
    getBalance(accounts.clipperAvailable(CLIP)),
    getBalance(accounts.payoutsPending(CLIP)),
    getBalance(accounts.platformRevenue()),
    getBalance(accounts.external()),
  ]);
  return { cash, escrow, holding, available, pending, revenue, external };
}

async function expectBalanced() {
  const tb = await getTrialBalance();
  expect(tb.totalCents).toBe(0);
  expect(tb.balanced).toBe(true);
}

describe("operaciones de dominio", () => {
  it("depósito: entra a la caja del anunciante y pasa al escrow", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    expect(await balances()).toMatchObject({ cash: 0, escrow: 10_000, external: -10_000 });
    await expectBalanced();
  });

  it("depósito repetido (doble webhook o doble clic) no duplica fondos", async () => {
    const input = { depositId: "d1", advertiserId: ADV, campaignId: CMP, amountCents: 10_000 };
    const a = await recordDeposit(input);
    const b = await recordDeposit(input);
    expect(a.deposit.created && a.funding.created).toBe(true);
    expect(b.deposit.created || b.funding.created).toBe(false);
    expect((await balances()).escrow).toBe(10_000);
    expect(await db.ledgerTransaction.count()).toBe(2);
  });

  it("ganancia: sale del escrow y se reparte entre clipero y plataforma", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    await recordEarning({
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 750,
      platformCents: 250,
    });
    expect(await balances()).toMatchObject({ escrow: 9_000, holding: 750, revenue: 250 });
    await expectBalanced();
  });

  it("ganancia sin comisión funciona (entrada en cero se omite)", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 1_000,
    });
    const r = await recordEarning({
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 500,
      platformCents: 0,
    });
    expect(r.transaction.entries).toHaveLength(2);
    expect((await balances()).holding).toBe(500);
  });

  it("ganancia que excede el escrow se rechaza", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 1_000,
    });
    await expect(
      recordEarning({
        earningId: "e1",
        campaignId: CMP,
        clipperId: CLIP,
        clipperCents: 900,
        platformCents: 300,
      }),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
    expect((await balances()).escrow).toBe(1_000);
  });

  it("ganancia repetida por el job no paga dos veces", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    const e = {
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 750,
      platformCents: 250,
    };
    await recordEarning(e);
    await recordEarning(e);
    await recordEarning(e);
    expect(await balances()).toMatchObject({ escrow: 9_000, holding: 750, revenue: 250 });
  });

  it("montos inválidos en operaciones", async () => {
    await expect(
      recordDeposit({ depositId: "d", advertiserId: ADV, campaignId: CMP, amountCents: 0 }),
    ).rejects.toBeInstanceOf(LedgerValidationError);
    await expect(
      recordEarning({
        earningId: "e",
        campaignId: CMP,
        clipperId: CLIP,
        clipperCents: -1,
        platformCents: 5,
      }),
    ).rejects.toBeInstanceOf(LedgerValidationError);
    await expect(
      recordEarning({
        earningId: "e",
        campaignId: CMP,
        clipperId: CLIP,
        clipperCents: 0,
        platformCents: 0,
      }),
    ).rejects.toBeInstanceOf(LedgerValidationError);
    await expect(
      requestPayout({ payoutId: "p", clipperId: CLIP, amountCents: 1.5 }),
    ).rejects.toBeInstanceOf(LedgerValidationError);
  });

  it("liberación: de retención a disponible, una sola vez", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    await recordEarning({
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 750,
      platformCents: 250,
    });
    await releaseEarning({ earningId: "e1", clipperId: CLIP, clipperCents: 750 });
    await releaseEarning({ earningId: "e1", clipperId: CLIP, clipperCents: 750 });
    expect(await balances()).toMatchObject({ holding: 0, available: 750 });
    await expectBalanced();
  });

  it("anulación: el dinero y la comisión vuelven al escrow", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    const e = {
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 750,
      platformCents: 250,
    };
    await recordEarning(e);
    await voidEarning(e);
    await voidEarning(e);
    expect(await balances()).toMatchObject({ escrow: 10_000, holding: 0, revenue: 0 });
    await expectBalanced();
  });

  it("no se puede liberar una ganancia ya anulada (no queda saldo en retención)", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    const e = {
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 750,
      platformCents: 250,
    };
    await recordEarning(e);
    await voidEarning(e);
    await expect(
      releaseEarning({ earningId: "e1", clipperId: CLIP, clipperCents: 750 }),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
  });

  it("retiro: solicitud y pago", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    await recordEarning({
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 3_000,
      platformCents: 1_000,
    });
    await releaseEarning({ earningId: "e1", clipperId: CLIP, clipperCents: 3_000 });

    await requestPayout({ payoutId: "p1", clipperId: CLIP, amountCents: 2_000 });
    expect(await balances()).toMatchObject({ available: 1_000, pending: 2_000 });

    await markPayoutPaid({
      payoutId: "p1",
      clipperId: CLIP,
      amountCents: 2_000,
      reference: "TRX-1",
    });
    await markPayoutPaid({
      payoutId: "p1",
      clipperId: CLIP,
      amountCents: 2_000,
      reference: "TRX-1",
    });
    expect(await balances()).toMatchObject({ available: 1_000, pending: 0, external: -8_000 });
    await expectBalanced();
  });

  it("retiro mayor al disponible se rechaza", async () => {
    await expect(
      requestPayout({ payoutId: "p1", clipperId: CLIP, amountCents: 1 }),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
  });

  it("retiro rechazado: vuelve al disponible", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    await recordEarning({
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 3_000,
      platformCents: 1_000,
    });
    await releaseEarning({ earningId: "e1", clipperId: CLIP, clipperCents: 3_000 });
    await requestPayout({ payoutId: "p1", clipperId: CLIP, amountCents: 2_500 });
    await rejectPayout({ payoutId: "p1", clipperId: CLIP, amountCents: 2_500 });
    expect(await balances()).toMatchObject({ available: 3_000, pending: 0 });
    // No se puede pagar un retiro ya rechazado: no queda nada pendiente.
    await expect(
      markPayoutPaid({ payoutId: "p1", clipperId: CLIP, amountCents: 2_500 }),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
  });

  it("reembolso: el sobrante del escrow vuelve al anunciante, una sola vez", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 10_000,
    });
    await recordEarning({
      earningId: "e1",
      campaignId: CMP,
      clipperId: CLIP,
      clipperCents: 750,
      platformCents: 250,
    });

    const r1 = await refundCampaignEscrow({ campaignId: CMP, advertiserId: ADV });
    const r2 = await refundCampaignEscrow({ campaignId: CMP, advertiserId: ADV });
    expect(r1?.created).toBe(true);
    expect(r2?.created).toBe(false);
    expect(r2?.transaction.id).toBe(r1?.transaction.id);
    expect(await balances()).toMatchObject({ escrow: 0, cash: 9_000 });
    await expectBalanced();
  });

  it("reembolso con escrow en cero no registra nada", async () => {
    expect(await refundCampaignEscrow({ campaignId: CMP, advertiserId: ADV })).toBeNull();
    expect(await db.ledgerTransaction.count()).toBe(0);
  });

  it("reembolsos simultáneos solo devuelven una vez", async () => {
    await recordDeposit({
      depositId: "d1",
      advertiserId: ADV,
      campaignId: CMP,
      amountCents: 5_000,
    });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => refundCampaignEscrow({ campaignId: CMP, advertiserId: ADV })),
    );
    expect(results.filter((r) => r?.created)).toHaveLength(1);
    expect(await balances()).toMatchObject({ escrow: 0, cash: 5_000 });
  });

  it("ciclo completo del MVP: el balance da cero en cada paso", async () => {
    const steps: Array<() => Promise<unknown>> = [
      () =>
        recordDeposit({ depositId: "d1", advertiserId: ADV, campaignId: CMP, amountCents: 25_000 }),
      () =>
        recordDeposit({ depositId: "d2", advertiserId: ADV, campaignId: CMP, amountCents: 5_000 }),
      () =>
        recordEarning({
          earningId: "e1",
          campaignId: CMP,
          clipperId: CLIP,
          clipperCents: 7_500,
          platformCents: 2_500,
        }),
      () =>
        recordEarning({
          earningId: "e2",
          campaignId: CMP,
          clipperId: "clip_2",
          clipperCents: 1_500,
          platformCents: 500,
        }),
      () =>
        voidEarning({
          earningId: "e2",
          campaignId: CMP,
          clipperId: "clip_2",
          clipperCents: 1_500,
          platformCents: 500,
        }),
      () => releaseEarning({ earningId: "e1", clipperId: CLIP, clipperCents: 7_500 }),
      () => requestPayout({ payoutId: "p1", clipperId: CLIP, amountCents: 5_000 }),
      () => markPayoutPaid({ payoutId: "p1", clipperId: CLIP, amountCents: 5_000 }),
      () => refundCampaignEscrow({ campaignId: CMP, advertiserId: ADV }),
    ];
    for (const step of steps) {
      await step();
      await step(); // todo repetido: idempotencia en cada paso
      await expectBalanced();
    }
    expect(await balances()).toEqual({
      cash: 20_000, // 30,000 depositado − 10,000 de ganancias válidas
      escrow: 0,
      holding: 0,
      available: 2_500,
      pending: 0,
      revenue: 2_500,
      external: -25_000, // 30,000 entraron, 5,000 salieron al clipero
    });
  });
});
