import "server-only";
import type { PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import type { IdentityInput } from "@/lib/identity/schema";

export async function getIdentity(userId: string, client: PrismaClient = db) {
  return client.identityVerification.findUnique({
    where: { userId },
    select: {
      status: true,
      fullName: true,
      docType: true,
      docLast4: true,
      rejectionReason: true,
      submittedAt: true,
      reviewedAt: true,
    },
  });
}

export async function isIdentityApproved(userId: string, client: PrismaClient = db) {
  const row = await client.identityVerification.findUnique({
    where: { userId },
    select: { status: true },
  });
  return row?.status === "APPROVED";
}

/**
 * Envía (o reenvía tras un rechazo) la verificación. Mientras está en revisión o ya
 * aprobada no se puede cambiar. El número de documento se guarda cifrado.
 */
export async function submitIdentity(
  input: IdentityInput & {
    userId: string;
    docFrontKey: string;
    docBackKey: string | null;
    selfieKey: string;
  },
  client: PrismaClient = db,
) {
  const current = await client.identityVerification.findUnique({
    where: { userId: input.userId },
    select: { status: true },
  });
  if (current?.status === "PENDING") {
    throw new DomainError("IDENTITY_PENDING", "Tu verificación ya está en revisión");
  }
  if (current?.status === "APPROVED") {
    throw new DomainError("IDENTITY_APPROVED", "Tu identidad ya está verificada");
  }
  const data = {
    status: "PENDING" as const,
    fullName: input.fullName,
    docType: input.docType,
    docNumberEnc: encrypt(input.docNumber),
    docLast4: input.docNumber.replace(/[^A-Z0-9]/g, "").slice(-4),
    birthDate: input.birthDate,
    docFrontKey: input.docFrontKey,
    docBackKey: input.docBackKey,
    selfieKey: input.selfieKey,
    rejectionReason: null,
    submittedAt: new Date(),
    reviewedAt: null,
    reviewerId: null,
  };
  return client.$transaction(async (tx) => {
    const row = await tx.identityVerification.upsert({
      where: { userId: input.userId },
      create: { userId: input.userId, ...data },
      update: data,
    });
    await audit(
      {
        actorId: input.userId,
        action: "identity.submit",
        entity: "IdentityVerification",
        entityId: input.userId,
        data: { docType: input.docType },
      },
      tx,
    );
    return row;
  });
}

export async function reviewIdentity(
  input: { reviewerId: string; userId: string; decision: "APPROVED" | "REJECTED"; reason?: string },
  client: PrismaClient = db,
) {
  const row = await client.identityVerification.findUnique({
    where: { userId: input.userId },
    select: { status: true },
  });
  if (!row) throw new NotFoundError("La verificación");
  if (row.status !== "PENDING") {
    throw new DomainError("ALREADY_REVIEWED", "Esta verificación ya fue revisada");
  }
  if (input.decision === "REJECTED" && !input.reason?.trim()) {
    throw new DomainError("REASON_REQUIRED", "Escribe el motivo del rechazo");
  }
  return client.$transaction(async (tx) => {
    const updated = await tx.identityVerification.update({
      where: { userId: input.userId },
      data: {
        status: input.decision,
        rejectionReason: input.decision === "REJECTED" ? input.reason!.trim().slice(0, 300) : null,
        reviewedAt: new Date(),
        reviewerId: input.reviewerId,
      },
    });
    await audit(
      {
        actorId: input.reviewerId,
        action: "identity.review",
        entity: "IdentityVerification",
        entityId: input.userId,
        data: { decision: input.decision },
      },
      tx,
    );
    return updated;
  });
}
