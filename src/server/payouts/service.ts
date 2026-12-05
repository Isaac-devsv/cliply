import type { Payout, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { decrypt, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import {
  InsufficientFundsError,
  accounts,
  getBalance,
  markPayoutPaid,
  rejectPayout,
  requestPayout,
  withLedgerTx,
} from "@/lib/ledger";
import { formatUSD } from "@/lib/money";
import { payoutDetailsSchema, type PayoutDetails } from "@/lib/payouts/schema";

/**
 * Retiros de cliperos.
 *  solicitar: CLIPPER_AVAILABLE → PAYOUTS_PENDING (Payout REQUESTED)
 *  pagar:     PAYOUTS_PENDING → EXTERNAL (PAID, con referencia bancaria)
 *  rechazar:  PAYOUTS_PENDING → CLIPPER_AVAILABLE (REJECTED, con motivo)
 * Cada paso es idempotente por la clave del ledger y el bloqueo de la fila del retiro.
 */

const OPEN = ["REQUESTED", "PROCESSING"] as const;

export async function savePayoutMethod(
  clipperId: string,
  details: PayoutDetails,
  client: PrismaClient = db,
): Promise<void> {
  const parsed = payoutDetailsSchema.parse(details);
  const profile = await client.clipperProfile.findUnique({ where: { userId: clipperId } });
  if (!profile) throw new DomainError("NO_PROFILE", "Completa tu perfil de clipero primero");
  await client.clipperProfile.update({
    where: { userId: clipperId },
    data: { payoutMethod: parsed.method, payoutDetailsEnc: encrypt(JSON.stringify(parsed)) },
  });
  await audit({
    actorId: clipperId,
    action: "payout.method_update",
    entity: "ClipperProfile",
    entityId: clipperId,
    data: { method: parsed.method },
  });
}

export async function getPayoutDetails(
  clipperId: string,
  client: PrismaClient = db,
): Promise<PayoutDetails | null> {
  const profile = await client.clipperProfile.findUnique({ where: { userId: clipperId } });
  if (!profile?.payoutDetailsEnc) return null;
  const r = payoutDetailsSchema.safeParse(JSON.parse(decrypt(profile.payoutDetailsEnc)));
  return r.success ? r.data : null;
}

export async function getWallet(clipperId: string, client: PrismaClient = db) {
  const [holding, available, pending] = await Promise.all([
    getBalance(accounts.clipperHolding(clipperId), client),
    getBalance(accounts.clipperAvailable(clipperId), client),
    getBalance(accounts.payoutsPending(clipperId), client),
  ]);
  return { holdingCents: holding, availableCents: available, pendingCents: pending };
}

export async function createPayoutRequest(
  input: { clipperId: string; amountCents: number; minCents: number },
  client: PrismaClient = db,
): Promise<Payout> {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    throw new DomainError("INVALID_AMOUNT", "Escribe un monto válido");
  }
  if (input.amountCents < input.minCents) {
    throw new DomainError("BELOW_MIN", `El retiro mínimo es ${formatUSD(input.minCents)}`);
  }
  try {
    return await withLedgerTx(client, async (tx) => {
      // Serializa las solicitudes del mismo clipero.
      await tx.$queryRaw`SELECT "userId" FROM "ClipperProfile" WHERE "userId" = ${input.clipperId} FOR UPDATE`;
      const profile = await tx.clipperProfile.findUnique({ where: { userId: input.clipperId } });
      if (!profile) throw new DomainError("NO_PROFILE", "Completa tu perfil de clipero primero");
      if (!profile.payoutMethod || !profile.payoutDetailsEnc) {
        throw new DomainError("NO_METHOD", "Agrega tus datos de pago antes de retirar");
      }
      const identity = await tx.identityVerification.findUnique({
        where: { userId: input.clipperId },
        select: { status: true },
      });
      if (identity?.status !== "APPROVED") {
        throw new DomainError(
          "IDENTITY_REQUIRED",
          identity?.status === "PENDING"
            ? "Tu verificación de identidad está en revisión; podrás retirar cuando la aprobemos"
            : "Verifica tu identidad antes de tu primer retiro",
        );
      }
      const open = await tx.payout.count({
        where: { clipperId: input.clipperId, status: { in: [...OPEN] } },
      });
      if (open > 0) {
        throw new DomainError(
          "OPEN_PAYOUT",
          "Ya tienes un retiro en proceso; espera a que se pague",
        );
      }
      const payout = await tx.payout.create({
        data: {
          clipperId: input.clipperId,
          amountCents: input.amountCents,
          method: profile.payoutMethod,
        },
      });
      await requestPayout(
        { payoutId: payout.id, clipperId: input.clipperId, amountCents: input.amountCents },
        tx,
      );
      await audit(
        {
          actorId: input.clipperId,
          action: "payout.request",
          entity: "Payout",
          entityId: payout.id,
          data: { amountCents: input.amountCents, method: profile.payoutMethod },
        },
        tx,
      );
      return payout;
    });
  } catch (e) {
    if (e instanceof InsufficientFundsError) {
      throw new DomainError("INSUFFICIENT", "No tienes saldo disponible suficiente");
    }
    throw e;
  }
}

async function lockPayout(tx: Parameters<Parameters<typeof withLedgerTx>[1]>[0], payoutId: string) {
  await tx.$queryRaw`SELECT id FROM "Payout" WHERE id = ${payoutId} FOR UPDATE`;
  const p = await tx.payout.findUnique({ where: { id: payoutId } });
  if (!p) throw new NotFoundError("El retiro");
  return p;
}

export async function markPayoutProcessing(
  input: { payoutId: string; adminId: string },
  client: PrismaClient = db,
) {
  return withLedgerTx(client, async (tx) => {
    const p = await lockPayout(tx, input.payoutId);
    if (p.status === "PROCESSING") return p;
    if (p.status !== "REQUESTED")
      throw new DomainError("INVALID_STATUS", "Este retiro ya fue procesado");
    const updated = await tx.payout.update({
      where: { id: p.id },
      data: { status: "PROCESSING", processedById: input.adminId },
    });
    await audit(
      { actorId: input.adminId, action: "payout.processing", entity: "Payout", entityId: p.id },
      tx,
    );
    return updated;
  });
}

export async function payPayout(
  input: { payoutId: string; adminId: string; reference: string },
  client: PrismaClient = db,
) {
  const reference = input.reference.trim();
  if (reference.length < 3 || reference.length > 100) {
    throw new DomainError("INVALID_REF", "Escribe la referencia del pago (3–100 caracteres)");
  }
  return withLedgerTx(client, async (tx) => {
    const p = await lockPayout(tx, input.payoutId);
    if (p.status === "PAID") return p;
    if (!OPEN.includes(p.status as (typeof OPEN)[number])) {
      throw new DomainError("INVALID_STATUS", "Este retiro fue rechazado");
    }
    const updated = await tx.payout.update({
      where: { id: p.id },
      data: { status: "PAID", reference, processedById: input.adminId, processedAt: new Date() },
    });
    await markPayoutPaid(
      { payoutId: p.id, clipperId: p.clipperId, amountCents: p.amountCents, reference },
      tx,
    );
    await audit(
      {
        actorId: input.adminId,
        action: "payout.paid",
        entity: "Payout",
        entityId: p.id,
        data: { amountCents: p.amountCents, reference },
      },
      tx,
    );
    return updated;
  });
}

export async function rejectPayoutRequest(
  input: { payoutId: string; adminId: string; reason: string },
  client: PrismaClient = db,
) {
  const reason = input.reason.trim();
  if (reason.length < 5 || reason.length > 500) {
    throw new DomainError("INVALID_REASON", "Explica el motivo del rechazo (5–500 caracteres)");
  }
  return withLedgerTx(client, async (tx) => {
    const p = await lockPayout(tx, input.payoutId);
    if (p.status === "REJECTED") return p;
    if (!OPEN.includes(p.status as (typeof OPEN)[number])) {
      throw new DomainError("INVALID_STATUS", "Este retiro ya fue pagado");
    }
    const updated = await tx.payout.update({
      where: { id: p.id },
      data: {
        status: "REJECTED",
        rejectionReason: reason,
        processedById: input.adminId,
        processedAt: new Date(),
      },
    });
    await rejectPayout({ payoutId: p.id, clipperId: p.clipperId, amountCents: p.amountCents }, tx);
    await audit(
      {
        actorId: input.adminId,
        action: "payout.reject",
        entity: "Payout",
        entityId: p.id,
        data: { reason },
      },
      tx,
    );
    return updated;
  });
}
