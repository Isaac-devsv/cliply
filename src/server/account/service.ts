import "server-only";
import type { PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { maskPayoutDetails } from "@/lib/payouts/schema";
import { getPayoutDetails } from "@/server/payouts/service";

export async function updateProfile(
  input: { userId: string; name: string; bio: string | null },
  client: PrismaClient = db,
) {
  return client.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: input.userId },
      data: { name: input.name, bio: input.bio },
    });
    await audit(
      { actorId: input.userId, action: "user.profile", entity: "User", entityId: user.id },
      tx,
    );
    return user;
  });
}

export async function updatePrivacy(
  input: { userId: string; showInRanking?: boolean; campaignEmails?: boolean },
  client: PrismaClient = db,
) {
  return client.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: input.userId },
      data: { showInRanking: input.showInRanking, campaignEmails: input.campaignEmails },
    });
    await audit(
      {
        actorId: input.userId,
        action: "user.privacy",
        entity: "User",
        entityId: user.id,
        data: { showInRanking: input.showInRanking, campaignEmails: input.campaignEmails },
      },
      tx,
    );
    return user;
  });
}

/**
 * Exportación de datos personales (derecho de acceso). Nunca incluye tokens ni los
 * datos de pago completos: solo su versión enmascarada.
 */
export async function exportUserData(userId: string, client: PrismaClient = db) {
  const user = await client.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      advertiserProfile: true,
      clipperProfile: {
        select: {
          level: true,
          trustScore: true,
          payoutMethod: true,
          createdAt: true,
          socialAccounts: {
            select: {
              platform: true,
              username: true,
              followerCount: true,
              status: true,
              connectedAt: true,
            },
          },
        },
      },
      campaigns: {
        select: { id: true, title: true, status: true, budgetCents: true, createdAt: true },
      },
      submissions: {
        select: { id: true, campaignId: true, videoUrl: true, status: true, submittedAt: true },
      },
      earnings: {
        select: {
          submissionId: true,
          verifiedViews: true,
          clipperCents: true,
          status: true,
          createdAt: true,
        },
      },
      deposits: { select: { id: true, amountCents: true, status: true, createdAt: true } },
      payouts: {
        select: { id: true, amountCents: true, status: true, method: true, createdAt: true },
      },
    },
  });
  const details = user.clipperProfile ? await getPayoutDetails(userId, client) : null;
  return {
    exportedAt: new Date().toISOString(),
    account: {
      email: user.email,
      name: user.name,
      bio: user.bio,
      publicCode: user.publicCode,
      country: user.country,
      roles: user.roles,
      showInRanking: user.showInRanking,
      createdAt: user.createdAt,
    },
    advertiserProfile: user.advertiserProfile,
    clipperProfile: user.clipperProfile
      ? { ...user.clipperProfile, payoutDetails: details ? maskPayoutDetails(details) : null }
      : null,
    campaigns: user.campaigns,
    submissions: user.submissions,
    earnings: user.earnings,
    deposits: user.deposits,
    payouts: user.payouts,
  };
}

/**
 * Solicitud de eliminación. No borramos al instante: el ledger y la ley exigen conservar
 * registros contables. Queda en auditoría para que un admin la procese (anonimizar).
 */
export async function requestAccountDeletion(
  input: { userId: string; reason?: string },
  client: PrismaClient = db,
) {
  const existing = await client.auditLog.findFirst({
    where: { entity: "User", entityId: input.userId, action: "user.deletion_requested" },
  });
  if (existing) return { alreadyRequested: true };
  await audit(
    {
      actorId: input.userId,
      action: "user.deletion_requested",
      entity: "User",
      entityId: input.userId,
      data: { reason: input.reason?.slice(0, 500) ?? null },
    },
    client,
  );
  return { alreadyRequested: false };
}
