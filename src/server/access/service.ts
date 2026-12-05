import { Prisma, type AccessRequest, type PrismaClient, type Role } from "@prisma/client";
import { requiresManualReview } from "@/lib/access/options";
import type { AccessRequestInput } from "@/lib/access/schema";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";

/**
 * Solicitudes de acceso.
 *
 *  registro ──▶ PENDING ──admin──▶ APPROVED (crea/actualiza el usuario con el rol) / REJECTED
 *
 * En beta (BETA_MODE=true) TODAS las solicitudes las revisa el admin. Con la plataforma
 * abierta se aprueban solas, salvo los anunciantes de Gobierno y Campaña electoral/partido.
 * Nadie obtiene ADMIN por esta vía (solo ADMIN_EMAILS).
 */

export type AccessDeps = {
  betaMode: boolean;
  adminEmails: readonly string[];
  now?: Date;
};

export type SubmitResult =
  | { status: "pending"; request: AccessRequest }
  | { status: "approved"; request: AccessRequest }
  | { status: "already"; request: AccessRequest };

function requestData(input: AccessRequestInput, now: Date) {
  const common = {
    name: input.name,
    acceptedTermsAt: now,
    socials: (Object.keys(input.socials ?? {}).length ? input.socials : Prisma.DbNull) as
      Prisma.InputJsonValue | typeof Prisma.DbNull,
    tiktokHandle: input.tiktokHandle ?? null,
  };
  if (input.role === "CLIPPER") {
    return {
      ...common,
      niches: input.niches,
      birthDate: input.birthDate,
      birthCountry: input.birthCountry,
      vertical: null,
      companyName: null,
      sector: null,
      pitch: null,
    };
  }
  return {
    ...common,
    niches: [],
    birthDate: null,
    birthCountry: null,
    vertical: input.vertical,
    companyName: input.companyName,
    sector: input.sector,
    pitch: input.pitch ?? null,
  };
}

/**
 * Registra (o actualiza) la solicitud de un correo para un rol. Idempotente: repetir el
 * envío actualiza los datos de la solicitud pendiente en lugar de duplicarla.
 */
export async function submitAccessRequest(
  input: AccessRequestInput,
  deps: AccessDeps,
  client: PrismaClient = db,
): Promise<SubmitResult> {
  const now = deps.now ?? new Date();
  const email = input.email.toLowerCase();

  const existingUser = await client.user.findUnique({ where: { email }, select: { roles: true } });
  if (existingUser?.roles.includes(input.role)) {
    const req = await client.accessRequest.findUnique({
      where: { email_role: { email, role: input.role } },
    });
    if (req) return { status: "already", request: req };
  }

  const data = requestData(input, now);
  const request = await client.$transaction(async (tx) => {
    const current = await tx.accessRequest.findUnique({
      where: { email_role: { email, role: input.role } },
    });
    if (current?.status === "APPROVED" && existingUser?.roles.includes(input.role)) {
      return current;
    }
    const saved = await tx.accessRequest.upsert({
      where: { email_role: { email, role: input.role } },
      create: { email, role: input.role, ...data },
      // Una solicitud rechazada puede volver a enviarse: queda pendiente otra vez.
      update: {
        ...data,
        status: "PENDING",
        reviewNote: null,
        reviewedById: null,
        reviewedAt: null,
      },
    });
    await audit(
      {
        actorId: null,
        action: current ? "access.resubmit" : "access.submit",
        entity: "AccessRequest",
        entityId: saved.id,
        data: { role: input.role, vertical: saved.vertical },
      },
      tx,
    );
    return saved;
  });

  if (request.status === "APPROVED") return { status: "already", request };

  const autoApprove = !deps.betaMode && !requiresManualReview(request.vertical);
  if (autoApprove) {
    const approved = await approveAccessRequest(
      { requestId: request.id, adminId: null },
      deps,
      client,
    );
    return { status: "approved", request: approved };
  }
  return { status: "pending", request };
}

/**
 * Aprueba una solicitud: crea el usuario (si no existe) y le agrega el rol con su perfil.
 * `adminId` null = aprobación automática (registro abierto). Los tipos sensibles exigen que
 * el admin confirme explícitamente que verificó a la entidad.
 */
export async function approveAccessRequest(
  input: { requestId: string; adminId: string | null; confirmSensitive?: boolean; note?: string },
  deps: Pick<AccessDeps, "adminEmails" | "now">,
  client: PrismaClient = db,
): Promise<AccessRequest> {
  const now = deps.now ?? new Date();
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AccessRequest" WHERE id = ${input.requestId} FOR UPDATE`;
    const req = await tx.accessRequest.findUnique({ where: { id: input.requestId } });
    if (!req) throw new NotFoundError("La solicitud");
    if (req.status === "APPROVED") return req;
    if (req.status !== "PENDING") {
      throw new DomainError("INVALID_STATUS", "Esta solicitud ya fue revisada");
    }
    if (requiresManualReview(req.vertical)) {
      if (!input.adminId) {
        throw new DomainError("NEEDS_REVIEW", "Esta solicitud la debe revisar el equipo");
      }
      if (!input.confirmSensitive) {
        throw new DomainError(
          "CONFIRM_SENSITIVE",
          "Confirma que verificaste la identidad y la autorización de esta entidad",
        );
      }
    }

    const roles: Role[] = [req.role];
    if (deps.adminEmails.includes(req.email)) roles.push("ADMIN");
    const existing = await tx.user.findUnique({ where: { email: req.email } });
    const user = existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: {
            roles: Array.from(new Set<Role>([...existing.roles, ...roles])),
            name: existing.name ?? req.name,
            onboardedAt: existing.onboardedAt ?? now,
          },
        })
      : await tx.user.create({
          data: {
            email: req.email,
            name: req.name,
            roles,
            onboardedAt: now,
            ...(req.birthCountry ? { country: req.birthCountry } : {}),
          },
        });

    const socials = (req.socials ?? Prisma.DbNull) as Prisma.InputJsonValue | typeof Prisma.DbNull;
    if (req.role === "ADVERTISER") {
      const profile = {
        companyName: req.companyName ?? req.name,
        vertical: req.vertical ?? "OTHER",
        sector: req.sector,
        pitch: req.pitch,
        socials,
      };
      await tx.advertiserProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...profile },
        update: profile,
      });
    } else if (req.role === "CLIPPER") {
      const profile = {
        niches: req.niches,
        birthDate: req.birthDate,
        birthCountry: req.birthCountry,
        tiktokHandle: req.tiktokHandle,
        socials,
      };
      await tx.clipperProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...profile },
        update: profile,
      });
    }

    const updated = await tx.accessRequest.update({
      where: { id: req.id },
      data: {
        status: "APPROVED",
        userId: user.id,
        reviewedById: input.adminId,
        reviewedAt: now,
        reviewNote: input.note?.trim() || null,
      },
    });
    await audit(
      {
        actorId: input.adminId,
        action: input.adminId ? "access.approve" : "access.auto_approve",
        entity: "AccessRequest",
        entityId: req.id,
        data: { role: req.role, vertical: req.vertical, userId: user.id },
      },
      tx,
    );
    return updated;
  });
}

export async function rejectAccessRequest(
  input: { requestId: string; adminId: string; note: string },
  client: PrismaClient = db,
): Promise<AccessRequest> {
  const note = input.note.trim();
  if (note.length < 5 || note.length > 500) {
    throw new DomainError("INVALID_REASON", "Escribe el motivo (5–500 caracteres)");
  }
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AccessRequest" WHERE id = ${input.requestId} FOR UPDATE`;
    const req = await tx.accessRequest.findUnique({ where: { id: input.requestId } });
    if (!req) throw new NotFoundError("La solicitud");
    if (req.status !== "PENDING") {
      throw new DomainError("INVALID_STATUS", "Esta solicitud ya fue revisada");
    }
    const updated = await tx.accessRequest.update({
      where: { id: req.id },
      data: {
        status: "REJECTED",
        reviewedById: input.adminId,
        reviewedAt: new Date(),
        reviewNote: note,
      },
    });
    await audit(
      {
        actorId: input.adminId,
        action: "access.reject",
        entity: "AccessRequest",
        entityId: req.id,
        data: { role: req.role },
      },
      tx,
    );
    return updated;
  });
}

/**
 * ¿Puede este correo iniciar sesión? Con la beta activa solo entran los admins y las
 * personas ya admitidas (con al menos un rol). Sin beta, cualquiera.
 */
export async function canSignIn(
  email: string,
  deps: Pick<AccessDeps, "betaMode" | "adminEmails">,
  client: PrismaClient = db,
): Promise<boolean> {
  if (!deps.betaMode) return true;
  const address = email.trim().toLowerCase();
  if (!address) return false;
  if (deps.adminEmails.includes(address)) return true;
  const user = await client.user.findUnique({ where: { email: address }, select: { roles: true } });
  return Boolean(user && user.roles.length > 0);
}

export function countPendingRequests(client: PrismaClient = db) {
  return client.accessRequest.count({ where: { status: "PENDING" } });
}
