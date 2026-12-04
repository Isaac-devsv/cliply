import {
  Prisma,
  type LedgerAccount,
  type LedgerAccountType,
  type PrismaClient,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { NON_NEGATIVE_ACCOUNTS, accountKey } from "./accounts";
import { IdempotencyConflictError, InsufficientFundsError } from "./errors";
import type {
  AccountRef,
  LedgerClient,
  PostResult,
  PostTransactionInput,
  PostedTransaction,
} from "./types";
import { normalizePostings } from "./validate";

/** El cliente raíz tiene $transaction; el de una transacción en curso no. */
function isRootClient(client: LedgerClient): client is PrismaClient {
  return "$transaction" in client;
}

/** Ejecuta fn dentro de una transacción de base de datos (reutiliza la actual si ya hay una). */
export async function withLedgerTx<T>(
  client: LedgerClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (isRootClient(client)) return client.$transaction(fn, { timeout: 15_000, maxWait: 10_000 });
  return fn(client);
}

/**
 * Obtiene o crea la cuenta de forma segura ante concurrencia
 * (INSERT ... ON CONFLICT DO NOTHING + SELECT).
 */
export async function ensureAccount(
  ref: AccountRef,
  client: LedgerClient = db,
): Promise<LedgerAccount> {
  const key = accountKey(ref);
  await client.$executeRaw`
    INSERT INTO "LedgerAccount" ("id", "key", "type", "ownerId", "createdAt")
    VALUES (${randomUUID()}, ${key}, ${ref.type}::"LedgerAccountType", ${ref.ownerId ?? null}, NOW())
    ON CONFLICT ("key") DO NOTHING`;
  return client.ledgerAccount.findUniqueOrThrow({ where: { key } });
}

async function balanceByAccountId(client: LedgerClient, accountId: string): Promise<number> {
  const agg = await client.ledgerEntry.aggregate({
    where: { accountId },
    _sum: { amountCents: true },
  });
  return agg._sum.amountCents ?? 0;
}

async function loadPosted(client: LedgerClient, id: string): Promise<PostedTransaction> {
  const tx = await client.ledgerTransaction.findUniqueOrThrow({
    where: { id },
    include: { entries: { include: { account: true } } },
  });
  return {
    id: tx.id,
    type: tx.type,
    idempotencyKey: tx.idempotencyKey,
    reference: tx.reference,
    createdAt: tx.createdAt,
    entries: tx.entries
      .map((e) => ({
        accountId: e.accountId,
        accountKey: e.account.key,
        amountCents: e.amountCents,
      }))
      .sort((a, b) => a.accountKey.localeCompare(b.accountKey)),
  };
}

function sameContent(
  existing: PostedTransaction,
  type: PostTransactionInput["type"],
  entries: { key: string; amountCents: number }[],
): boolean {
  if (existing.type !== type) return false;
  if (existing.entries.length !== entries.length) return false;
  return existing.entries.every(
    (e, i) => e.accountKey === entries[i]!.key && e.amountCents === entries[i]!.amountCents,
  );
}

/**
 * Registra un asiento de doble entrada de forma atómica e idempotente.
 *
 * - Valida que las entradas sumen 0 (y la base de datos lo vuelve a verificar al confirmar).
 * - Bloquea las cuentas involucradas (SELECT ... FOR UPDATE, en orden) para serializar
 *   movimientos concurrentes sobre las mismas cuentas.
 * - Si la clave de idempotencia ya existe con el mismo contenido, devuelve la transacción
 *   original (created=false). Si existe con otro contenido, lanza IdempotencyConflictError.
 * - Rechaza el asiento si deja en negativo una cuenta que no lo permite.
 */
export async function postTransaction(
  input: PostTransactionInput,
  client: LedgerClient = db,
): Promise<PostResult> {
  const entries = normalizePostings(input);

  try {
    return await withLedgerTx(client, async (tx) => {
      const accounts = new Map<string, LedgerAccount>();
      for (const e of entries) accounts.set(e.key, await ensureAccount(e.ref, tx));

      // Bloqueo en orden de id para evitar deadlocks.
      const ids = [...accounts.values()].map((a) => a.id).sort();
      await tx.$queryRaw`SELECT "id" FROM "LedgerAccount" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`;

      // Con las cuentas bloqueadas, la verificación de idempotencia no tiene carreras.
      const existing = await tx.ledgerTransaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true },
      });
      if (existing) {
        const posted = await loadPosted(tx, existing.id);
        if (!sameContent(posted, input.type, entries)) {
          throw new IdempotencyConflictError(input.idempotencyKey);
        }
        return { transaction: posted, created: false };
      }

      // Verificar saldos no negativos.
      for (const e of entries) {
        const account = accounts.get(e.key)!;
        if (e.amountCents >= 0 || !NON_NEGATIVE_ACCOUNTS.has(account.type)) continue;
        const balance = await balanceByAccountId(tx, account.id);
        if (balance + e.amountCents < 0) {
          throw new InsufficientFundsError(e.key, balance, -e.amountCents);
        }
      }

      const created = await tx.ledgerTransaction.create({
        data: {
          type: input.type,
          idempotencyKey: input.idempotencyKey,
          reference: input.reference ?? null,
          metadata: input.metadata,
          entries: {
            create: entries.map((e) => ({
              accountId: accounts.get(e.key)!.id,
              amountCents: e.amountCents,
            })),
          },
        },
        select: { id: true },
      });
      return { transaction: await loadPosted(tx, created.id), created: true };
    });
  } catch (err) {
    // Carrera entre dos transacciones nuevas con la misma clave y cuentas recién creadas:
    // la segunda falla por unicidad; devolvemos la original si el contenido coincide.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002" &&
      isRootClient(client)
    ) {
      const existing = await client.ledgerTransaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true },
      });
      if (existing) {
        const posted = await loadPosted(client, existing.id);
        if (!sameContent(posted, input.type, entries)) {
          throw new IdempotencyConflictError(input.idempotencyKey);
        }
        return { transaction: posted, created: false };
      }
    }
    throw err;
  }
}

/** Busca una transacción por su clave de idempotencia. */
export async function findTransactionByKey(
  idempotencyKey: string,
  client: LedgerClient = db,
): Promise<PostedTransaction | null> {
  const tx = await client.ledgerTransaction.findUnique({
    where: { idempotencyKey },
    select: { id: true },
  });
  return tx ? loadPosted(client, tx.id) : null;
}

// ─── Saldos (siempre calculados desde las entradas) ────────────────

export async function getBalance(ref: AccountRef, client: LedgerClient = db): Promise<number> {
  const agg = await client.ledgerEntry.aggregate({
    where: { account: { key: accountKey(ref) } },
    _sum: { amountCents: true },
  });
  return agg._sum.amountCents ?? 0;
}

/** Saldos de todas las cuentas de un dueño (usuario o campaña), por tipo. */
export async function getOwnerBalances(
  ownerId: string,
  client: LedgerClient = db,
): Promise<Partial<Record<LedgerAccountType, number>>> {
  const rows = await client.$queryRaw<{ type: LedgerAccountType; balance: bigint }[]>`
    SELECT a."type", COALESCE(SUM(e."amountCents"), 0)::bigint AS balance
      FROM "LedgerAccount" a
      LEFT JOIN "LedgerEntry" e ON e."accountId" = a."id"
     WHERE a."ownerId" = ${ownerId}
     GROUP BY a."type"`;
  return Object.fromEntries(rows.map((r) => [r.type, Number(r.balance)]));
}

export type TrialBalance = {
  /** Suma de todas las entradas del ledger. Debe ser 0. */
  totalCents: number;
  balanced: boolean;
  byType: Record<LedgerAccountType, number>;
  /** Transacciones cuyas entradas no suman 0 (debería estar vacío siempre). */
  unbalancedTransactionIds: string[];
  transactionCount: number;
  entryCount: number;
};

/** Balance de comprobación: la suma de todas las cuentas debe ser 0. */
export async function getTrialBalance(client: LedgerClient = db): Promise<TrialBalance> {
  const [byTypeRows, unbalanced, transactionCount, entryCount] = await Promise.all([
    client.$queryRaw<{ type: LedgerAccountType; total: bigint }[]>`
      SELECT a."type", COALESCE(SUM(e."amountCents"), 0)::bigint AS total
        FROM "LedgerEntry" e JOIN "LedgerAccount" a ON a."id" = e."accountId"
       GROUP BY a."type"`,
    client.$queryRaw<{ transactionId: string }[]>`
      SELECT "transactionId" FROM "LedgerEntry"
       GROUP BY "transactionId" HAVING SUM("amountCents") <> 0`,
    client.ledgerTransaction.count(),
    client.ledgerEntry.count(),
  ]);

  const byType: Record<LedgerAccountType, number> = {
    ADVERTISER_CASH: 0,
    CAMPAIGN_ESCROW: 0,
    CLIPPER_HOLDING: 0,
    CLIPPER_AVAILABLE: 0,
    PLATFORM_REVENUE: 0,
    PAYOUTS_PENDING: 0,
    EXTERNAL: 0,
  };
  for (const r of byTypeRows) byType[r.type] = Number(r.total);
  const totalCents = Object.values(byType).reduce((s, v) => s + v, 0);

  return {
    totalCents,
    balanced: totalCents === 0 && unbalanced.length === 0,
    byType,
    unbalancedTransactionIds: unbalanced.map((u) => u.transactionId),
    transactionCount,
    entryCount,
  };
}

/** Saldos de un tipo de cuenta para varios dueños (p. ej. el escrow de varias campañas). */
export async function getBalancesByOwners(
  type: LedgerAccountType,
  ownerIds: string[],
  client: LedgerClient = db,
): Promise<Map<string, number>> {
  if (ownerIds.length === 0) return new Map();
  const rows = await client.$queryRaw<{ ownerId: string; balance: bigint }[]>`
    SELECT a."ownerId", COALESCE(SUM(e."amountCents"), 0)::bigint AS balance
      FROM "LedgerAccount" a
      LEFT JOIN "LedgerEntry" e ON e."accountId" = a."id"
     WHERE a."type" = ${type}::"LedgerAccountType" AND a."ownerId" IN (${Prisma.join(ownerIds)})
     GROUP BY a."ownerId"`;
  return new Map(rows.map((r) => [r.ownerId, Number(r.balance)]));
}
