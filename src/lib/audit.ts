import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type AuditInput = {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  /** Nunca incluir tokens, contraseñas ni datos de pago en texto plano. */
  data?: Prisma.InputJsonValue;
};

export async function audit(input: AuditInput, client: Prisma.TransactionClient = db) {
  await client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      data: input.data,
    },
  });
}
