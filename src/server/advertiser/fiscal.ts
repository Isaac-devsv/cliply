import "server-only";
import type { PrismaClient } from "@prisma/client";
import { fiscalSchema, type FiscalInfo } from "@/lib/advertiser/fiscal";
import { audit } from "@/lib/audit";
import { decrypt, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";

/** Guarda la información fiscal cifrada. El registro de auditoría no incluye los datos. */
export async function saveFiscalInfo(
  userId: string,
  info: FiscalInfo,
  client: PrismaClient = db,
): Promise<void> {
  const profile = await client.advertiserProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError("El perfil de anunciante");
  await client.advertiserProfile.update({
    where: { userId },
    data: {
      fiscalType: info.personType,
      fiscalDataEnc: encrypt(JSON.stringify(info)),
      fiscalCompletedAt: new Date(),
      // El NIT de la empresa queda también como dato de facturación visible para el admin.
      ...(info.personType === "COMPANY" ? { taxId: info.taxIdNumber } : {}),
    },
  });
  await audit({
    actorId: userId,
    action: "advertiser.fiscal_update",
    entity: "AdvertiserProfile",
    entityId: userId,
    data: { personType: info.personType },
  });
}

/** Lee la información fiscal (solo para el dueño o un admin). Null si no existe o no se puede leer. */
export async function readFiscalInfo(
  userId: string,
  client: PrismaClient = db,
): Promise<FiscalInfo | null> {
  const p = await client.advertiserProfile.findUnique({
    where: { userId },
    select: { fiscalDataEnc: true },
  });
  if (!p?.fiscalDataEnc) return null;
  try {
    const parsed = fiscalSchema.safeParse(JSON.parse(decrypt(p.fiscalDataEnc)));
    return parsed.success ? parsed.data : null;
  } catch {
    console.error("[fiscal] DECRYPT_FAILED");
    return null;
  }
}
