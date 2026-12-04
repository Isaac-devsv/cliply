import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  IdempotencyConflictError,
  InsufficientFundsError,
  accounts,
  getBalance,
  getOwnerBalances,
  getTrialBalance,
  postTransaction,
} from "@/lib/ledger";
import { resetLedger, uid } from "./helpers";

beforeEach(resetLedger);
afterAll(() => db.$disconnect());

function deposit(userId: string, cents: number, key = uid("dep")) {
  return postTransaction({
    type: "DEPOSIT",
    idempotencyKey: key,
    postings: [
      { account: accounts.external(), amountCents: -cents },
      { account: accounts.advertiserCash(userId), amountCents: cents },
    ],
  });
}

describe("postTransaction", () => {
  it("registra un asiento y los saldos salen de las entradas", async () => {
    const { transaction, created } = await deposit("adv1", 5_000);
    expect(created).toBe(true);
    expect(transaction.entries).toHaveLength(2);
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(5_000);
    expect(await getBalance(accounts.external())).toBe(-5_000);
    expect(await getBalance(accounts.advertiserCash("nadie"))).toBe(0);
  });

  it("es idempotente: la misma clave dos veces no duplica el dinero", async () => {
    const first = await deposit("adv1", 5_000, "dep-fijo");
    const second = await deposit("adv1", 5_000, "dep-fijo");
    expect(second.created).toBe(false);
    expect(second.transaction.id).toBe(first.transaction.id);
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(5_000);
    expect(await db.ledgerTransaction.count()).toBe(1);
    expect(await db.ledgerEntry.count()).toBe(2);
  });

  it("detecta una clave reutilizada con otro contenido", async () => {
    await deposit("adv1", 5_000, "dep-fijo");
    await expect(deposit("adv1", 6_000, "dep-fijo")).rejects.toBeInstanceOf(
      IdempotencyConflictError,
    );
    await expect(deposit("adv2", 5_000, "dep-fijo")).rejects.toBeInstanceOf(
      IdempotencyConflictError,
    );
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(5_000);
  });

  it("una clave reutilizada con otro tipo de transacción es conflicto", async () => {
    await deposit("adv1", 5_000, "k1");
    await expect(
      postTransaction({
        type: "ADJUSTMENT",
        idempotencyKey: "k1",
        postings: [
          { account: accounts.external(), amountCents: -5_000 },
          { account: accounts.advertiserCash("adv1"), amountCents: 5_000 },
        ],
      }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
  });

  it("rechaza dejar en negativo una cuenta protegida y no guarda nada", async () => {
    await deposit("adv1", 1_000);
    const before = await db.ledgerEntry.count();
    await expect(
      postTransaction({
        type: "ESCROW_FUNDING",
        idempotencyKey: uid("fund"),
        postings: [
          { account: accounts.advertiserCash("adv1"), amountCents: -1_001 },
          { account: accounts.campaignEscrow("c1"), amountCents: 1_001 },
        ],
      }),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
    expect(await db.ledgerEntry.count()).toBe(before);
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(1_000);
    expect(await getBalance(accounts.campaignEscrow("c1"))).toBe(0);
  });

  it("permite vaciar una cuenta exactamente hasta cero", async () => {
    await deposit("adv1", 1_000);
    await postTransaction({
      type: "ESCROW_FUNDING",
      idempotencyKey: uid("fund"),
      postings: [
        { account: accounts.advertiserCash("adv1"), amountCents: -1_000 },
        { account: accounts.campaignEscrow("c1"), amountCents: 1_000 },
      ],
    });
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(0);
  });

  it("EXTERNAL sí puede ser negativa", async () => {
    await deposit("adv1", 10_000);
    expect(await getBalance(accounts.external())).toBe(-10_000);
  });

  it("un error en una transacción externa revierte también el asiento", async () => {
    await expect(
      db.$transaction(async (tx) => {
        await postTransaction(
          {
            type: "DEPOSIT",
            idempotencyKey: "dentro-de-tx",
            postings: [
              { account: accounts.external(), amountCents: -500 },
              { account: accounts.advertiserCash("adv1"), amountCents: 500 },
            ],
          },
          tx,
        );
        throw new Error("falla de negocio posterior");
      }),
    ).rejects.toThrow("falla de negocio posterior");
    expect(await db.ledgerTransaction.count()).toBe(0);
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(0);
  });

  it("guarda referencia y metadatos", async () => {
    const { transaction } = await postTransaction({
      type: "DEPOSIT",
      idempotencyKey: "con-meta",
      reference: "deposit_123",
      metadata: { campaignId: "c1" },
      postings: [
        { account: accounts.external(), amountCents: -1 },
        { account: accounts.advertiserCash("adv1"), amountCents: 1 },
      ],
    });
    const row = await db.ledgerTransaction.findUniqueOrThrow({ where: { id: transaction.id } });
    expect(row.reference).toBe("deposit_123");
    expect(row.metadata).toEqual({ campaignId: "c1" });
  });
});

describe("concurrencia", () => {
  it("10 envíos simultáneos con la misma clave crean una sola transacción", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => deposit("adv1", 2_500, "misma-clave")),
    );
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.transaction.id)).size).toBe(1);
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(2_500);
    expect(await db.ledgerTransaction.count()).toBe(1);
  });

  it("retiros simultáneos nunca dejan la cuenta en negativo", async () => {
    await deposit("adv1", 1_000);
    const attempts = Array.from({ length: 8 }, (_, i) =>
      postTransaction({
        type: "ESCROW_FUNDING",
        idempotencyKey: `fund-${i}`,
        postings: [
          { account: accounts.advertiserCash("adv1"), amountCents: -300 },
          { account: accounts.campaignEscrow("c1"), amountCents: 300 },
        ],
      }).then(
        () => "ok" as const,
        (e: unknown) =>
          e instanceof InsufficientFundsError ? ("sin-fondos" as const) : Promise.reject(e),
      ),
    );
    const outcomes = await Promise.all(attempts);
    expect(outcomes.filter((o) => o === "ok")).toHaveLength(3); // 3 × 300 = 900 ≤ 1000
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(100);
    expect(await getBalance(accounts.campaignEscrow("c1"))).toBe(900);
  });

  it("crear la misma cuenta en paralelo no la duplica", async () => {
    await Promise.all(Array.from({ length: 6 }, (_, i) => deposit("nuevo", 10, `p-${i}`)));
    expect(await db.ledgerAccount.count({ where: { key: "ADVERTISER_CASH:nuevo" } })).toBe(1);
    expect(await getBalance(accounts.advertiserCash("nuevo"))).toBe(60);
  });
});

describe("integridad en la base de datos", () => {
  it("Postgres rechaza una transacción descuadrada aunque se salte el servicio", async () => {
    const a = await db.ledgerAccount.create({
      data: { key: "EXTERNAL", type: "EXTERNAL" },
    });
    const b = await db.ledgerAccount.create({
      data: { key: "ADVERTISER_CASH:x", type: "ADVERTISER_CASH", ownerId: "x" },
    });
    await expect(
      db.ledgerTransaction.create({
        data: {
          type: "ADJUSTMENT",
          idempotencyKey: "descuadrada",
          entries: {
            create: [
              { accountId: a.id, amountCents: -100 },
              { accountId: b.id, amountCents: 99 },
            ],
          },
        },
      }),
    ).rejects.toThrow(/no cuadra/);
    expect(await db.ledgerTransaction.count()).toBe(0);
  });

  it("Postgres rechaza transacciones de una sola entrada", async () => {
    const a = await db.ledgerAccount.create({ data: { key: "EXTERNAL", type: "EXTERNAL" } });
    await expect(
      db.$executeRawUnsafe(`
        WITH t AS (
          INSERT INTO "LedgerTransaction" ("id","type","idempotencyKey","createdAt")
          VALUES ('t1','ADJUSTMENT','una-sola',NOW()) RETURNING "id")
        INSERT INTO "LedgerEntry" ("id","transactionId","accountId","amountCents","createdAt")
        SELECT 'e1', t."id", '${a.id}', 0 + 0 + 1 - 1 + 0, NOW() FROM t`),
    ).rejects.toThrow();
    expect(await db.ledgerTransaction.count()).toBe(0);
  });

  it("Postgres rechaza montos en cero", async () => {
    const a = await db.ledgerAccount.create({ data: { key: "EXTERNAL", type: "EXTERNAL" } });
    const b = await db.ledgerAccount.create({
      data: { key: "PLATFORM_REVENUE", type: "PLATFORM_REVENUE" },
    });
    await expect(
      db.ledgerTransaction.create({
        data: {
          type: "ADJUSTMENT",
          idempotencyKey: "ceros",
          entries: {
            create: [
              { accountId: a.id, amountCents: 0 },
              { accountId: b.id, amountCents: 0 },
            ],
          },
        },
      }),
    ).rejects.toThrow();
  });

  it("el ledger es de solo inserción: no se puede editar ni borrar", async () => {
    await deposit("adv1", 1_000);
    const entry = await db.ledgerEntry.findFirstOrThrow();
    await expect(
      db.ledgerEntry.update({ where: { id: entry.id }, data: { amountCents: 1 } }),
    ).rejects.toThrow(/solo inserción/);
    await expect(db.ledgerEntry.delete({ where: { id: entry.id } })).rejects.toThrow(
      /solo inserción/,
    );
    const tx = await db.ledgerTransaction.findFirstOrThrow();
    await expect(
      db.ledgerTransaction.update({ where: { id: tx.id }, data: { reference: "x" } }),
    ).rejects.toThrow(/solo inserción/);
    expect(await getBalance(accounts.advertiserCash("adv1"))).toBe(1_000);
  });
});

describe("saldos y balance de comprobación", () => {
  it("un ledger vacío está balanceado", async () => {
    const tb = await getTrialBalance();
    expect(tb.totalCents).toBe(0);
    expect(tb.balanced).toBe(true);
    expect(tb.transactionCount).toBe(0);
  });

  it("agrupa saldos por dueño", async () => {
    await deposit("u1", 3_000);
    await postTransaction({
      type: "ADJUSTMENT",
      idempotencyKey: uid("adj"),
      postings: [
        { account: accounts.external(), amountCents: -700 },
        { account: accounts.clipperAvailable("u1"), amountCents: 700 },
      ],
    });
    expect(await getOwnerBalances("u1")).toEqual({
      ADVERTISER_CASH: 3_000,
      CLIPPER_AVAILABLE: 700,
    });
  });

  it("fuzz: 300 operaciones aleatorias mantienen el balance en cero y sin saldos negativos", async () => {
    // Generador pseudoaleatorio determinista para que el test sea reproducible.
    let seed = 42;
    const rand = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    const users = ["a", "b", "c"];
    const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)]!;
    let rejected = 0;

    for (let i = 0; i < 300; i++) {
      const amount = 1 + Math.floor(rand() * 5_000);
      const u = pick(users);
      const op = Math.floor(rand() * 4);
      const postings =
        op === 0
          ? [
              { account: accounts.external(), amountCents: -amount },
              { account: accounts.advertiserCash(u), amountCents: amount },
            ]
          : op === 1
            ? [
                { account: accounts.advertiserCash(u), amountCents: -amount },
                { account: accounts.campaignEscrow(`c-${u}`), amountCents: amount },
              ]
            : op === 2
              ? [
                  { account: accounts.campaignEscrow(`c-${u}`), amountCents: -amount },
                  {
                    account: accounts.clipperHolding(pick(users)),
                    amountCents: amount - Math.floor(amount / 4),
                  },
                  { account: accounts.platformRevenue(), amountCents: Math.floor(amount / 4) },
                ].filter((p) => p.amountCents !== 0)
              : [
                  { account: accounts.clipperHolding(u), amountCents: -amount },
                  { account: accounts.clipperAvailable(u), amountCents: amount },
                ];
      try {
        await postTransaction({ type: "ADJUSTMENT", idempotencyKey: `fuzz-${i}`, postings });
      } catch (e) {
        if (!(e instanceof InsufficientFundsError)) throw e;
        rejected++;
      }
    }

    const tb = await getTrialBalance();
    expect(tb.totalCents).toBe(0);
    expect(tb.balanced).toBe(true);
    expect(tb.unbalancedTransactionIds).toEqual([]);
    expect(rejected).toBeGreaterThan(0); // el fuzz sí ejercita los rechazos

    const negatives = await db.$queryRaw<{ key: string }[]>`
      SELECT a."key" FROM "LedgerAccount" a JOIN "LedgerEntry" e ON e."accountId" = a."id"
       WHERE a."type" <> 'EXTERNAL'
       GROUP BY a."key" HAVING SUM(e."amountCents") < 0`;
    expect(negatives).toEqual([]);
  });
});
