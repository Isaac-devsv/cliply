import { Prisma, type Deposit, type PaymentProviderKind, type PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { accounts, getBalance, recordDeposit, withLedgerTx } from "@/lib/ledger";
import { getFundingStatus } from "@/server/campaigns/service";
import { announceCampaign } from "@/server/community/service";

/**
 * Depósitos de anunciantes.
 *
 *  1. El anunciante transfiere y sube el comprobante → Deposit PENDING (uno a la vez por campaña).
 *  2. El admin verifica la transferencia en el banco y confirma con la referencia bancaria →
 *     Deposit CONFIRMED + asientos en el ledger (depósito y fondeo del escrow) en UNA transacción.
 *     Si el escrow cubre el presupuesto, la campaña pasa a ACTIVE.
 *  3. O lo rechaza con un motivo → FAILED; el anunciante puede volver a intentarlo.
 *
 * Confirmar es idempotente: repetirlo (doble clic, reintento) no mueve dinero dos veces.
 * La referencia bancaria es única por proveedor, así una misma transferencia no se usa dos veces.
 */

async function lockDeposit(tx: Prisma.TransactionClient, depositId: string) {
  await tx.$queryRaw`SELECT id FROM "Deposit" WHERE id = ${depositId} FOR UPDATE`;
}

export async function createDeposit(
  input: {
    campaignId: string;
    advertiserId: string;
    provider?: PaymentProviderKind;
    proofUrl: string | null;
  },
  client: PrismaClient = db,
): Promise<Deposit> {
  return client.$transaction(async (tx) => {
    // Bloquear la campaña serializa los envíos simultáneos del mismo anunciante.
    await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${input.campaignId} FOR UPDATE`;
    const campaign = await tx.campaign.findFirst({
      where: { id: input.campaignId, advertiserId: input.advertiserId },
    });
    if (!campaign) throw new NotFoundError("La campaña");
    if (campaign.status !== "PENDING_FUNDING") {
      throw new DomainError("INVALID_STATUS", "Esta campaña no está esperando fondeo");
    }
    const funding = await getFundingStatus(campaign, tx);
    if (funding.pendingDeposit) {
      throw new DomainError(
        "PENDING_DEPOSIT",
        "Ya enviaste un comprobante para esta campaña; lo estamos revisando",
      );
    }
    if (funding.remainingCents <= 0) {
      throw new DomainError("ALREADY_FUNDED", "La campaña ya está completamente fondeada");
    }
    const deposit = await tx.deposit.create({
      data: {
        advertiserId: input.advertiserId,
        campaignId: input.campaignId,
        amountCents: funding.remainingCents,
        provider: input.provider ?? "MANUAL",
        proofUrl: input.proofUrl,
      },
    });
    await audit(
      {
        actorId: input.advertiserId,
        action: "deposit.create",
        entity: "Deposit",
        entityId: deposit.id,
        data: { campaignId: input.campaignId, amountCents: deposit.amountCents },
      },
      tx,
    );
    return deposit;
  });
}

export type ConfirmDepositResult = {
  deposit: Deposit;
  /** false si el depósito ya estaba confirmado (reintento idempotente). */
  created: boolean;
  activated: boolean;
};

export async function confirmDeposit(
  input: { depositId: string; adminId: string; providerRef: string },
  client: PrismaClient = db,
): Promise<ConfirmDepositResult> {
  const providerRef = input.providerRef.trim();
  if (providerRef.length < 3 || providerRef.length > 100) {
    throw new DomainError(
      "INVALID_REF",
      "Escribe la referencia de la transferencia (3–100 caracteres)",
    );
  }
  try {
    const result = await withLedgerTx(client, async (tx) => {
      await lockDeposit(tx, input.depositId);
      const deposit = await tx.deposit.findUnique({
        where: { id: input.depositId },
        include: { campaign: true },
      });
      if (!deposit) throw new NotFoundError("El depósito");
      if (deposit.status === "CONFIRMED") {
        return { deposit, created: false, activated: false };
      }
      if (deposit.status !== "PENDING") {
        throw new DomainError(
          "INVALID_STATUS",
          "Este depósito fue rechazado; no se puede confirmar",
        );
      }

      const confirmed = await tx.deposit.update({
        where: { id: deposit.id },
        data: {
          status: "CONFIRMED",
          providerRef,
          confirmedById: input.adminId,
          confirmedAt: new Date(),
        },
      });
      await recordDeposit(
        {
          depositId: deposit.id,
          advertiserId: deposit.advertiserId,
          campaignId: deposit.campaignId,
          amountCents: deposit.amountCents,
        },
        tx,
      );

      // Activa la campaña si el escrow ya cubre el presupuesto.
      await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${deposit.campaignId} FOR UPDATE`;
      const campaign = await tx.campaign.findUniqueOrThrow({ where: { id: deposit.campaignId } });
      const escrow = await getBalance(accounts.campaignEscrow(campaign.id), tx);
      let activated = false;
      if (campaign.status === "PENDING_FUNDING" && escrow >= campaign.budgetCents) {
        await tx.campaign.update({ where: { id: campaign.id }, data: { status: "ACTIVE" } });
        activated = true;
      }

      await audit(
        {
          actorId: input.adminId,
          action: "deposit.confirm",
          entity: "Deposit",
          entityId: deposit.id,
          data: {
            campaignId: deposit.campaignId,
            amountCents: deposit.amountCents,
            providerRef,
            activated,
          },
        },
        tx,
      );
      return { deposit: confirmed, created: true, activated };
    });
    // Campaña recién activada: el bot la publica en "Anuncios de campaña" (el correo a los
    // cliperos sale aparte, con sendPendingCampaignEmails). Si falla, no deshace el depósito.
    if (result.activated) {
      await announceCampaign(result.deposit.campaignId, client).catch((e) =>
        console.error("[announce]", (e as Error).message),
      );
    }
    return result;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new DomainError(
        "DUPLICATE_REF",
        "Esa referencia bancaria ya se usó para confirmar otro depósito",
      );
    }
    throw e;
  }
}

export async function rejectDeposit(
  input: { depositId: string; adminId: string; reason: string },
  client: PrismaClient = db,
): Promise<Deposit> {
  const reason = input.reason.trim();
  if (reason.length < 5 || reason.length > 500) {
    throw new DomainError("INVALID_REASON", "Explica el motivo del rechazo (5–500 caracteres)");
  }
  return client.$transaction(async (tx) => {
    await lockDeposit(tx, input.depositId);
    const deposit = await tx.deposit.findUnique({ where: { id: input.depositId } });
    if (!deposit) throw new NotFoundError("El depósito");
    if (deposit.status === "FAILED") return deposit;
    if (deposit.status !== "PENDING") {
      throw new DomainError("INVALID_STATUS", "Solo se pueden rechazar depósitos en revisión");
    }
    const updated = await tx.deposit.update({
      where: { id: deposit.id },
      data: {
        status: "FAILED",
        failureReason: reason,
        confirmedById: input.adminId,
        confirmedAt: new Date(),
      },
    });
    await audit(
      {
        actorId: input.adminId,
        action: "deposit.reject",
        entity: "Deposit",
        entityId: deposit.id,
        data: { campaignId: deposit.campaignId, reason },
      },
      tx,
    );
    return updated;
  });
}
