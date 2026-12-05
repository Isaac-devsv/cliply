import "server-only";
import type { Vertical } from "@prisma/client";
import { ADVERTISER_TYPE_VALUES, REVIEW_VERTICALS } from "@/lib/access/options";
import { db } from "@/lib/db";
import { isIdentityApproved } from "@/server/identity/service";

export type AdvertiserContext = {
  vertical: Vertical | null;
  companyName: string | null;
  /** Cuenta de Campaña electoral/partido (solo existe si el admin la aprobó). */
  political: boolean;
  /** Tipos que puede usar en sus campañas. */
  verticals: Vertical[];
  /** Identidad verificada (KYC): requisito para fondear campañas. */
  identityApproved: boolean;
};

/** Qué puede hacer el anunciante según su perfil (lo decide el servidor, nunca el formulario). */
export async function getAdvertiserContext(
  userId: string,
  currentVertical?: Vertical,
): Promise<AdvertiserContext> {
  const [p, identityApproved] = await Promise.all([
    db.advertiserProfile.findUnique({
      where: { userId },
      select: { vertical: true, companyName: true },
    }),
    isIdentityApproved(userId),
  ]);
  const vertical = p?.vertical ?? null;
  const political = vertical === "POLITICAL";
  const verticals: Vertical[] = political
    ? ["POLITICAL"]
    : ADVERTISER_TYPE_VALUES.filter((v) => !REVIEW_VERTICALS.includes(v) || v === vertical);
  // Campañas antiguas con un tipo que ya no está en la lista: se conserva para editarlas.
  if (
    currentVertical &&
    !verticals.includes(currentVertical) &&
    !REVIEW_VERTICALS.includes(currentVertical)
  ) {
    verticals.push(currentVertical);
  }
  return {
    vertical,
    companyName: p?.companyName ?? null,
    political,
    verticals,
    identityApproved,
  };
}
