import type { CampaignApplication, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";

/**
 * Postulaciones a campañas confidenciales.
 *
 *  clipero se postula ──▶ PENDING ──anunciante──▶ APPROVED (ve el brief y puede enviar clips)
 *                                     └─────────▶ REJECTED (puede reconsiderarse y admitirse)
 *
 * Solo el dueño de la campaña decide. Las campañas no confidenciales no usan postulaciones.
 */

export async function applyToCampaign(
  input: { campaignId: string; clipperId: string; message?: string | null; now?: Date },
  client: PrismaClient = db,
): Promise<CampaignApplication> {
  const now = input.now ?? new Date();
  const message = input.message?.trim().slice(0, 500) || null;
  const campaign = await client.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign || !["ACTIVE", "PAUSED", "COMPLETED"].includes(campaign.status)) {
    throw new NotFoundError("La campaña");
  }
  if (!campaign.confidential) {
    throw new DomainError("NOT_CONFIDENTIAL", "Esta campaña no requiere postulación");
  }
  if (campaign.status !== "ACTIVE" || now > campaign.endsAt) {
    throw new DomainError("CAMPAIGN_CLOSED", "Esta campaña ya no recibe postulaciones");
  }
  if (campaign.advertiserId === input.clipperId) {
    throw new DomainError("OWN_CAMPAIGN", "No puedes postularte a tu propia campaña");
  }
  return client.$transaction(async (tx) => {
    const current = await tx.campaignApplication.findUnique({
      where: { campaignId_clipperId: { campaignId: campaign.id, clipperId: input.clipperId } },
    });
    if (current && current.status !== "PENDING") {
      throw new DomainError(
        "ALREADY_DECIDED",
        current.status === "APPROVED"
          ? "Ya fuiste admitido en esta campaña"
          : "El anunciante ya revisó tu postulación",
      );
    }
    const saved = current
      ? await tx.campaignApplication.update({ where: { id: current.id }, data: { message } })
      : await tx.campaignApplication.create({
          data: { campaignId: campaign.id, clipperId: input.clipperId, message },
        });
    if (!current) {
      await audit(
        {
          actorId: input.clipperId,
          action: "application.create",
          entity: "CampaignApplication",
          entityId: saved.id,
          data: { campaignId: campaign.id },
        },
        tx,
      );
    }
    return saved;
  });
}

export async function decideApplication(
  input: {
    applicationId: string;
    advertiserId: string;
    decision: "APPROVED" | "REJECTED";
    note?: string | null;
  },
  client: PrismaClient = db,
): Promise<CampaignApplication> {
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "CampaignApplication" WHERE id = ${input.applicationId} FOR UPDATE`;
    const app = await tx.campaignApplication.findUnique({
      where: { id: input.applicationId },
      include: { campaign: { select: { advertiserId: true } } },
    });
    // Mismo error si no existe o no es del anunciante: no revela postulaciones ajenas.
    if (!app || app.campaign.advertiserId !== input.advertiserId) {
      throw new NotFoundError("La postulación");
    }
    if (app.status === input.decision) return app;
    if (app.status === "APPROVED") {
      throw new DomainError("ALREADY_APPROVED", "Este clipero ya fue admitido");
    }
    const updated = await tx.campaignApplication.update({
      where: { id: app.id },
      data: {
        status: input.decision,
        decidedAt: new Date(),
        decisionNote: input.note?.trim().slice(0, 300) || null,
      },
    });
    await audit(
      {
        actorId: input.advertiserId,
        action: input.decision === "APPROVED" ? "application.approve" : "application.reject",
        entity: "CampaignApplication",
        entityId: app.id,
        data: { from: app.status, to: input.decision },
      },
      tx,
    );
    return updated;
  });
}

/** ¿Puede este clipero ver el detalle y enviar clips? (siempre sí en campañas abiertas). */
export async function isAdmitted(
  campaign: { id: string; confidential: boolean },
  clipperId: string,
  client: PrismaClient = db,
): Promise<boolean> {
  if (!campaign.confidential) return true;
  const app = await client.campaignApplication.findUnique({
    where: { campaignId_clipperId: { campaignId: campaign.id, clipperId } },
    select: { status: true },
  });
  return app?.status === "APPROVED";
}

/** Postulaciones de las campañas del anunciante, con el perfil público del clipero. */
export function listApplicationsForAdvertiser(
  advertiserId: string,
  filter: { campaignId?: string; status?: "PENDING" | "APPROVED" | "REJECTED" } = {},
  client: PrismaClient = db,
) {
  return client.campaignApplication.findMany({
    where: {
      campaign: { advertiserId, ...(filter.campaignId ? { id: filter.campaignId } : {}) },
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 200,
    select: {
      id: true,
      status: true,
      message: true,
      createdAt: true,
      decidedAt: true,
      campaign: { select: { id: true, title: true } },
      clipper: {
        select: {
          id: true,
          name: true,
          publicCode: true,
          clipperProfile: {
            select: {
              level: true,
              niches: true,
              socialAccounts: {
                where: { status: "ACTIVE", platform: "TIKTOK" },
                select: { username: true, followerCount: true },
                take: 1,
              },
            },
          },
          _count: { select: { submissions: { where: { status: "APPROVED" } } } },
        },
      },
    },
  });
}
