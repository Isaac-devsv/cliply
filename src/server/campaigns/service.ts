import type { Campaign, CampaignStatus, Prisma, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import type { CampaignInput, CampaignIntent } from "@/lib/campaigns/schema";
import { DEFAULT_CLIPPER_SHARE_BPS } from "@/lib/campaigns/schema";
import { canTransition, isEditable } from "@/lib/campaigns/status";
import { parseLocalDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { accounts, getBalance, refundCampaignEscrow, withLedgerTx } from "@/lib/ledger";

/**
 * Servicio de campañas: reglas de negocio + persistencia. Las server actions solo
 * autentican, validan con Zod y delegan aquí (el dueño se verifica en cada operación).
 */

type Client = PrismaClient | Prisma.TransactionClient;

export type CampaignContext = {
  /** El anunciante es de tipo Campaña electoral/partido (lo decide el servidor, no el formulario). */
  political: boolean;
};

function toData(input: CampaignInput, intent: CampaignIntent, ctx: CampaignContext) {
  return {
    title: input.title,
    objective: input.objective,
    description: input.description,
    vertical: input.vertical,
    rules: input.rules,
    sourceAssets: input.sourceAssets,
    hashtags: input.hashtags,
    budgetCents: input.budgetCents,
    cpmCents: input.cpmCents,
    perClipCapCents: input.perClipCapCents,
    minFollowers: input.minFollowers,
    startsAt: parseLocalDate(input.startDate)!,
    endsAt: parseLocalDate(input.endDate, true)!,
    notPoliticalDeclaration: ctx.political ? false : input.notPoliticalDeclaration,
    politicalContent: ctx.political,
    confidential: input.confidential,
    publicTitle: input.confidential ? input.publicTitle : null,
    publicBrief: input.confidential ? input.publicBrief : null,
    communityChatRequested: input.communityChat,
    aiBrief: (input.aiBrief ?? undefined) as Prisma.InputJsonValue | undefined,
    status: (intent === "submit" ? "PENDING_FUNDING" : "DRAFT") as CampaignStatus,
  };
}

/** Carga la campaña verificando que pertenece al anunciante. */
export async function getOwnedCampaign(
  campaignId: string,
  advertiserId: string,
  client: Client = db,
): Promise<Campaign> {
  const c = await client.campaign.findFirst({ where: { id: campaignId, advertiserId } });
  if (!c) throw new NotFoundError("La campaña");
  return c;
}

/** Bloquea la fila de la campaña hasta el fin de la transacción (evita carreras). */
async function lockCampaign(tx: Prisma.TransactionClient, campaignId: string) {
  await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${campaignId} FOR UPDATE`;
}

async function hasPendingDeposit(client: Client, campaignId: string) {
  return (await client.deposit.count({ where: { campaignId, status: "PENDING" } })) > 0;
}

export async function createCampaign(
  advertiserId: string,
  input: CampaignInput,
  intent: CampaignIntent,
  client: PrismaClient = db,
  ctx: CampaignContext = { political: false },
): Promise<Campaign> {
  return client.$transaction(async (tx) => {
    const campaign = await tx.campaign.create({
      data: {
        ...toData(input, intent, ctx),
        advertiserId,
        clipperShareBps: DEFAULT_CLIPPER_SHARE_BPS,
      },
    });
    await audit(
      {
        actorId: advertiserId,
        action: intent === "submit" ? "campaign.create_submit" : "campaign.create_draft",
        entity: "Campaign",
        entityId: campaign.id,
        data: { budgetCents: campaign.budgetCents, cpmCents: campaign.cpmCents },
      },
      tx,
    );
    return campaign;
  });
}

export async function updateCampaign(
  campaignId: string,
  advertiserId: string,
  input: CampaignInput,
  intent: CampaignIntent,
  client: PrismaClient = db,
  ctx: CampaignContext = { political: false },
): Promise<Campaign> {
  return client.$transaction(async (tx) => {
    await lockCampaign(tx, campaignId);
    const current = await getOwnedCampaign(campaignId, advertiserId, tx);
    if (!isEditable(current.status, await hasPendingDeposit(tx, campaignId))) {
      throw new DomainError(
        "NOT_EDITABLE",
        "Esta campaña ya no se puede editar (tiene un depósito en revisión o ya está activa)",
      );
    }
    const campaign = await tx.campaign.update({
      where: { id: campaignId },
      data: toData(input, intent, ctx),
    });
    await audit(
      {
        actorId: advertiserId,
        action: "campaign.update",
        entity: "Campaign",
        entityId: campaignId,
        data: { status: campaign.status },
      },
      tx,
    );
    return campaign;
  });
}

async function transition(
  campaignId: string,
  advertiserId: string,
  to: CampaignStatus,
  allowedFrom: CampaignStatus[],
  action: string,
  client: PrismaClient,
  extraCheck?: (tx: Prisma.TransactionClient, c: Campaign) => Promise<void>,
): Promise<Campaign> {
  return client.$transaction(async (tx) => {
    await lockCampaign(tx, campaignId);
    const c = await getOwnedCampaign(campaignId, advertiserId, tx);
    if (!allowedFrom.includes(c.status) || !canTransition(c.status, to)) {
      throw new DomainError("INVALID_STATUS", "Esta acción no está disponible en el estado actual");
    }
    if (extraCheck) await extraCheck(tx, c);
    if (c.status === to) return c;
    const updated = await tx.campaign.update({ where: { id: campaignId }, data: { status: to } });
    await audit(
      {
        actorId: advertiserId,
        action,
        entity: "Campaign",
        entityId: campaignId,
        data: { from: c.status, to },
      },
      tx,
    );
    return updated;
  });
}

export function pauseCampaign(campaignId: string, advertiserId: string, client: PrismaClient = db) {
  return transition(
    campaignId,
    advertiserId,
    "PAUSED",
    ["ACTIVE", "PAUSED"],
    "campaign.pause",
    client,
  );
}

export function resumeCampaign(
  campaignId: string,
  advertiserId: string,
  client: PrismaClient = db,
) {
  return transition(
    campaignId,
    advertiserId,
    "ACTIVE",
    ["PAUSED", "ACTIVE"],
    "campaign.resume",
    client,
    async (_tx, c) => {
      if (c.endsAt.getTime() < Date.now()) {
        throw new DomainError("ENDED", "La campaña ya terminó; no se puede reanudar");
      }
    },
  );
}

/** Cancela una campaña sin fondos (borrador o pendiente de fondeo). */
export function cancelUnfundedCampaign(
  campaignId: string,
  advertiserId: string,
  client: PrismaClient = db,
) {
  return transition(
    campaignId,
    advertiserId,
    "CANCELLED",
    ["DRAFT", "PENDING_FUNDING"],
    "campaign.cancel",
    client,
    async (tx) => {
      if (await hasPendingDeposit(tx, campaignId)) {
        throw new DomainError(
          "PENDING_DEPOSIT",
          "Tienes un comprobante en revisión. Espera a que el equipo lo procese antes de cancelar.",
        );
      }
    },
  );
}

/** Borra un borrador que nunca tuvo depósitos. */
export async function deleteDraft(
  campaignId: string,
  advertiserId: string,
  client: PrismaClient = db,
): Promise<void> {
  await client.$transaction(async (tx) => {
    await lockCampaign(tx, campaignId);
    const c = await getOwnedCampaign(campaignId, advertiserId, tx);
    if (c.status !== "DRAFT") {
      throw new DomainError("INVALID_STATUS", "Solo se pueden eliminar borradores");
    }
    if ((await tx.deposit.count({ where: { campaignId } })) > 0) {
      throw new DomainError("HAS_DEPOSITS", "La campaña tiene depósitos registrados; cancélala");
    }
    await tx.campaign.delete({ where: { id: campaignId } });
    await audit(
      {
        actorId: advertiserId,
        action: "campaign.delete",
        entity: "Campaign",
        entityId: campaignId,
      },
      tx,
    );
  });
}

export type FundingStatus = {
  budgetCents: number;
  /** Suma de depósitos confirmados. */
  fundedCents: number;
  /** Saldo actual del escrow (calculado desde el ledger). */
  escrowCents: number;
  /** Lo que falta depositar para cubrir el presupuesto. */
  remainingCents: number;
  pendingDeposit: { id: string; amountCents: number; createdAt: Date } | null;
};

export async function getFundingStatus(
  campaign: Pick<Campaign, "id" | "budgetCents">,
  client: Client = db,
): Promise<FundingStatus> {
  const [confirmed, pending, escrowCents] = await Promise.all([
    client.deposit.aggregate({
      where: { campaignId: campaign.id, status: "CONFIRMED" },
      _sum: { amountCents: true },
    }),
    client.deposit.findFirst({
      where: { campaignId: campaign.id, status: "PENDING" },
      select: { id: true, amountCents: true, createdAt: true },
    }),
    getBalance(accounts.campaignEscrow(campaign.id), client),
  ]);
  const fundedCents = confirmed._sum.amountCents ?? 0;
  return {
    budgetCents: campaign.budgetCents,
    fundedCents,
    escrowCents,
    remainingCents: Math.max(0, campaign.budgetCents - fundedCents),
    pendingDeposit: pending,
  };
}

/**
 * Cierra una campaña con escrow (ACTIVE/PAUSED): COMPLETED al terminar su vigencia o
 * CANCELLED si el anunciante la cancela. El saldo restante del escrow vuelve a la caja del
 * anunciante en la misma transacción. Las ganancias en retención siguen su curso; si se
 * anulan después, su monto también vuelve al anunciante. Idempotente.
 */
export async function closeCampaign(
  input: {
    campaignId: string;
    to: "COMPLETED" | "CANCELLED";
    actorId: string | null;
    /** Si se indica, solo el dueño puede cerrarla. */
    advertiserId?: string;
    reason?: string;
  },
  client: PrismaClient = db,
): Promise<{ campaign: Campaign; refundedCents: number }> {
  return withLedgerTx(client, async (tx) => {
    await lockCampaign(tx, input.campaignId);
    const c = input.advertiserId
      ? await getOwnedCampaign(input.campaignId, input.advertiserId, tx)
      : await tx.campaign.findUnique({ where: { id: input.campaignId } });
    if (!c) throw new NotFoundError("La campaña");

    let campaign = c;
    if (c.status === "ACTIVE" || c.status === "PAUSED") {
      campaign = await tx.campaign.update({ where: { id: c.id }, data: { status: input.to } });
    } else if (c.status !== "COMPLETED" && c.status !== "CANCELLED") {
      throw new DomainError("INVALID_STATUS", "Esta campaña no está activa");
    }
    const refund = await refundCampaignEscrow(
      { campaignId: c.id, advertiserId: c.advertiserId },
      tx,
    );
    const refundedCents = refund?.created
      ? (refund.transaction.entries.find((e) => e.amountCents > 0)?.amountCents ?? 0)
      : 0;
    if (campaign.status !== c.status || refund?.created) {
      await audit(
        {
          actorId: input.actorId,
          action: input.to === "CANCELLED" ? "campaign.cancel" : "campaign.complete",
          entity: "Campaign",
          entityId: c.id,
          data: {
            from: c.status,
            to: campaign.status,
            refundedCents,
            reason: input.reason ?? null,
          },
        },
        tx,
      );
    }
    return { campaign, refundedCents };
  });
}

/** Cierra las campañas cuya vigencia terminó (job). */
export async function closeExpiredCampaigns(now: Date = new Date(), client: PrismaClient = db) {
  const expired = await client.campaign.findMany({
    where: { status: { in: ["ACTIVE", "PAUSED"] }, endsAt: { lt: now } },
    select: { id: true },
  });
  let refundedCents = 0;
  for (const { id } of expired) {
    const r = await closeCampaign(
      { campaignId: id, to: "COMPLETED", actorId: null, reason: "fin de vigencia" },
      client,
    );
    refundedCents += r.refundedCents;
  }
  return { closed: expired.length, refundedCents };
}
