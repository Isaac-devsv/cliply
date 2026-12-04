import { db } from "@/lib/db";
import { accounts } from "./accounts";
import { LedgerValidationError } from "./errors";
import {
  ensureAccount,
  findTransactionByKey,
  getBalance,
  postTransaction,
  withLedgerTx,
} from "./service";
import type { LedgerClient, Posting, PostResult } from "./types";

/**
 * Operaciones de dominio. Cada una es un asiento con una clave de idempotencia
 * derivada del id de la entidad de negocio, así que repetirla nunca mueve dinero dos veces.
 *
 *  Depósito          EXTERNAL          → ADVERTISER_CASH
 *  Fondeo            ADVERTISER_CASH   → CAMPAIGN_ESCROW
 *  Ganancia          CAMPAIGN_ESCROW   → CLIPPER_HOLDING + PLATFORM_REVENUE
 *  Liberación        CLIPPER_HOLDING   → CLIPPER_AVAILABLE
 *  Anulación         CLIPPER_HOLDING + PLATFORM_REVENUE → CAMPAIGN_ESCROW
 *  Solicitud retiro  CLIPPER_AVAILABLE → PAYOUTS_PENDING
 *  Retiro pagado     PAYOUTS_PENDING   → EXTERNAL
 *  Retiro rechazado  PAYOUTS_PENDING   → CLIPPER_AVAILABLE
 *  Reembolso         CAMPAIGN_ESCROW   → ADVERTISER_CASH
 *  Reembolso tardío  CAMPAIGN_ESCROW   → ADVERTISER_CASH (ganancia anulada tras el cierre)
 */

export const ledgerKeys = {
  deposit: (depositId: string) => `deposit:${depositId}`,
  escrowFunding: (depositId: string) => `escrow-funding:${depositId}`,
  earning: (earningId: string) => `earning:${earningId}`,
  release: (earningId: string) => `release:${earningId}`,
  void: (earningId: string) => `void:${earningId}`,
  payoutRequest: (payoutId: string) => `payout-request:${payoutId}`,
  payoutPaid: (payoutId: string) => `payout-paid:${payoutId}`,
  payoutRejected: (payoutId: string) => `payout-rejected:${payoutId}`,
  refund: (campaignId: string) => `refund:${campaignId}`,
  refundVoided: (earningId: string) => `refund-voided:${earningId}`,
};

function positive(name: string, cents: number) {
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new LedgerValidationError(`${name} debe ser un entero positivo en centavos (${cents})`);
  }
}

function nonNegative(name: string, cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new LedgerValidationError(`${name} no puede ser negativo (${cents})`);
  }
}

/** Quita entradas en cero (p. ej. comisión 0) antes de registrar. */
function compact(postings: Posting[]): Posting[] {
  return postings.filter((p) => p.amountCents !== 0);
}

// ─── Entrada de dinero ─────────────────────────────────────────────

/**
 * Depósito confirmado de un anunciante para una campaña: entra el dinero a su caja
 * y se mueve de inmediato al escrow de la campaña (dos asientos, una sola transacción).
 */
export async function recordDeposit(
  input: { depositId: string; advertiserId: string; campaignId: string; amountCents: number },
  client: LedgerClient = db,
): Promise<{ deposit: PostResult; funding: PostResult }> {
  positive("El depósito", input.amountCents);
  return withLedgerTx(client, async (tx) => {
    const deposit = await postTransaction(
      {
        type: "DEPOSIT",
        idempotencyKey: ledgerKeys.deposit(input.depositId),
        reference: input.depositId,
        metadata: { campaignId: input.campaignId },
        postings: [
          { account: accounts.external(), amountCents: -input.amountCents },
          { account: accounts.advertiserCash(input.advertiserId), amountCents: input.amountCents },
        ],
      },
      tx,
    );
    const funding = await postTransaction(
      {
        type: "ESCROW_FUNDING",
        idempotencyKey: ledgerKeys.escrowFunding(input.depositId),
        reference: input.campaignId,
        metadata: { depositId: input.depositId },
        postings: [
          { account: accounts.advertiserCash(input.advertiserId), amountCents: -input.amountCents },
          { account: accounts.campaignEscrow(input.campaignId), amountCents: input.amountCents },
        ],
      },
      tx,
    );
    return { deposit, funding };
  });
}

// ─── Ganancias ─────────────────────────────────────────────────────

export async function recordEarning(
  input: {
    earningId: string;
    campaignId: string;
    clipperId: string;
    clipperCents: number;
    platformCents: number;
  },
  client: LedgerClient = db,
): Promise<PostResult> {
  nonNegative("La parte del clipero", input.clipperCents);
  nonNegative("La comisión", input.platformCents);
  const gross = input.clipperCents + input.platformCents;
  positive("La ganancia bruta", gross);
  return postTransaction(
    {
      type: "EARNING",
      idempotencyKey: ledgerKeys.earning(input.earningId),
      reference: input.earningId,
      metadata: { campaignId: input.campaignId },
      postings: compact([
        { account: accounts.campaignEscrow(input.campaignId), amountCents: -gross },
        { account: accounts.clipperHolding(input.clipperId), amountCents: input.clipperCents },
        { account: accounts.platformRevenue(), amountCents: input.platformCents },
      ]),
    },
    client,
  );
}

export async function releaseEarning(
  input: { earningId: string; clipperId: string; clipperCents: number },
  client: LedgerClient = db,
): Promise<PostResult> {
  positive("El monto a liberar", input.clipperCents);
  return postTransaction(
    {
      type: "RELEASE",
      idempotencyKey: ledgerKeys.release(input.earningId),
      reference: input.earningId,
      postings: [
        { account: accounts.clipperHolding(input.clipperId), amountCents: -input.clipperCents },
        { account: accounts.clipperAvailable(input.clipperId), amountCents: input.clipperCents },
      ],
    },
    client,
  );
}

/** Anula una ganancia en retención: el dinero (incluida la comisión) vuelve al escrow. */
export async function voidEarning(
  input: {
    earningId: string;
    campaignId: string;
    clipperId: string;
    clipperCents: number;
    platformCents: number;
  },
  client: LedgerClient = db,
): Promise<PostResult> {
  nonNegative("La parte del clipero", input.clipperCents);
  nonNegative("La comisión", input.platformCents);
  const gross = input.clipperCents + input.platformCents;
  positive("La ganancia bruta", gross);
  return postTransaction(
    {
      type: "VOID",
      idempotencyKey: ledgerKeys.void(input.earningId),
      reference: input.earningId,
      metadata: { campaignId: input.campaignId },
      postings: compact([
        { account: accounts.clipperHolding(input.clipperId), amountCents: -input.clipperCents },
        { account: accounts.platformRevenue(), amountCents: -input.platformCents },
        { account: accounts.campaignEscrow(input.campaignId), amountCents: gross },
      ]),
    },
    client,
  );
}

// ─── Retiros ───────────────────────────────────────────────────────

export async function requestPayout(
  input: { payoutId: string; clipperId: string; amountCents: number },
  client: LedgerClient = db,
): Promise<PostResult> {
  positive("El retiro", input.amountCents);
  return postTransaction(
    {
      type: "PAYOUT_REQUEST",
      idempotencyKey: ledgerKeys.payoutRequest(input.payoutId),
      reference: input.payoutId,
      postings: [
        { account: accounts.clipperAvailable(input.clipperId), amountCents: -input.amountCents },
        { account: accounts.payoutsPending(input.clipperId), amountCents: input.amountCents },
      ],
    },
    client,
  );
}

export async function markPayoutPaid(
  input: { payoutId: string; clipperId: string; amountCents: number; reference?: string },
  client: LedgerClient = db,
): Promise<PostResult> {
  positive("El retiro", input.amountCents);
  return postTransaction(
    {
      type: "PAYOUT_PAID",
      idempotencyKey: ledgerKeys.payoutPaid(input.payoutId),
      reference: input.payoutId,
      metadata: input.reference ? { bankReference: input.reference } : undefined,
      postings: [
        { account: accounts.payoutsPending(input.clipperId), amountCents: -input.amountCents },
        { account: accounts.external(), amountCents: input.amountCents },
      ],
    },
    client,
  );
}

export async function rejectPayout(
  input: { payoutId: string; clipperId: string; amountCents: number },
  client: LedgerClient = db,
): Promise<PostResult> {
  positive("El retiro", input.amountCents);
  return postTransaction(
    {
      type: "PAYOUT_REJECTED",
      idempotencyKey: ledgerKeys.payoutRejected(input.payoutId),
      reference: input.payoutId,
      postings: [
        { account: accounts.payoutsPending(input.clipperId), amountCents: -input.amountCents },
        { account: accounts.clipperAvailable(input.clipperId), amountCents: input.amountCents },
      ],
    },
    client,
  );
}

// ─── Cierre de campaña ─────────────────────────────────────────────

/**
 * Devuelve al anunciante todo el saldo restante del escrow de la campaña.
 * Idempotente: si ya se reembolsó, devuelve el reembolso original.
 * Devuelve null si el escrow está en cero y nunca hubo reembolso.
 */
export async function refundCampaignEscrow(
  input: { campaignId: string; advertiserId: string },
  client: LedgerClient = db,
): Promise<PostResult | null> {
  const key = ledgerKeys.refund(input.campaignId);
  return withLedgerTx(client, async (tx) => {
    // Bloquear el escrow antes de leer el saldo para que nadie lo mueva entre medio.
    const escrow = await ensureAccount(accounts.campaignEscrow(input.campaignId), tx);
    await tx.$queryRaw`SELECT "id" FROM "LedgerAccount" WHERE "id" = ${escrow.id} FOR UPDATE`;

    const existing = await findTransactionByKey(key, tx);
    if (existing) return { transaction: existing, created: false };

    const balance = await getBalance(accounts.campaignEscrow(input.campaignId), tx);
    if (balance === 0) return null;

    return postTransaction(
      {
        type: "REFUND",
        idempotencyKey: key,
        reference: input.campaignId,
        postings: [
          { account: accounts.campaignEscrow(input.campaignId), amountCents: -balance },
          { account: accounts.advertiserCash(input.advertiserId), amountCents: balance },
        ],
      },
      tx,
    );
  });
}

/**
 * Una ganancia anulada después del cierre devuelve su bruto al escrow de una campaña ya
 * reembolsada: ese monto vuelve también al anunciante, con su propia clave de idempotencia.
 */
export async function refundVoidedEarning(
  input: { earningId: string; campaignId: string; advertiserId: string; amountCents: number },
  client: LedgerClient = db,
): Promise<PostResult> {
  positive("El reembolso", input.amountCents);
  return postTransaction(
    {
      type: "REFUND",
      idempotencyKey: ledgerKeys.refundVoided(input.earningId),
      reference: input.campaignId,
      metadata: { earningId: input.earningId },
      postings: [
        { account: accounts.campaignEscrow(input.campaignId), amountCents: -input.amountCents },
        { account: accounts.advertiserCash(input.advertiserId), amountCents: input.amountCents },
      ],
    },
    client,
  );
}
