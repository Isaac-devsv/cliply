import type { LedgerAccountType, LedgerTxType, Prisma, PrismaClient } from "@prisma/client";

/**
 * Convención de signos del ledger de Cliply:
 *   amountCents > 0  → el dinero ENTRA a la cuenta
 *   amountCents < 0  → el dinero SALE de la cuenta
 * Una transferencia de A a B es { A: -x, B: +x }. Las entradas de cada transacción suman 0,
 * así que la suma de todas las cuentas (balance de comprobación) siempre es 0.
 * EXTERNAL representa el mundo exterior: su saldo negativo es el dinero que hay dentro de Cliply.
 */

export type LedgerClient = PrismaClient | Prisma.TransactionClient;

export type AccountRef = {
  type: LedgerAccountType;
  /** userId (anunciante/clipero) o campaignId (escrow). null para cuentas del sistema. */
  ownerId?: string | null;
};

export type Posting = {
  account: AccountRef;
  amountCents: number;
};

export type PostTransactionInput = {
  type: LedgerTxType;
  /** Clave única: repetir la misma operación nunca la duplica. */
  idempotencyKey: string;
  reference?: string | null;
  metadata?: Prisma.InputJsonValue;
  postings: Posting[];
};

export type PostedTransaction = {
  id: string;
  type: LedgerTxType;
  idempotencyKey: string;
  reference: string | null;
  createdAt: Date;
  entries: { accountId: string; accountKey: string; amountCents: number }[];
};

export type PostResult = {
  transaction: PostedTransaction;
  /** false si la clave ya existía y se devolvió la transacción original. */
  created: boolean;
};
