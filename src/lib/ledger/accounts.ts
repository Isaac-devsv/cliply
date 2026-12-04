import type { LedgerAccountType } from "@prisma/client";
import { LedgerValidationError } from "./errors";
import type { AccountRef } from "./types";

/** Cuentas del sistema: únicas, sin dueño. */
export const SYSTEM_ACCOUNTS: ReadonlySet<LedgerAccountType> = new Set([
  "PLATFORM_REVENUE",
  "EXTERNAL",
]);

/**
 * Cuentas que nunca pueden quedar en negativo. EXTERNAL es negativa por diseño;
 * PLATFORM_REVENUE puede bajar por reversos pero nunca debería ser negativa.
 */
export const NON_NEGATIVE_ACCOUNTS: ReadonlySet<LedgerAccountType> = new Set([
  "ADVERTISER_CASH",
  "CAMPAIGN_ESCROW",
  "CLIPPER_HOLDING",
  "CLIPPER_AVAILABLE",
  "PAYOUTS_PENDING",
  "PLATFORM_REVENUE",
]);

/** Tipo de dueño esperado (solo documental; ownerId no tiene FK). */
export const OWNER_KIND: Record<LedgerAccountType, "user" | "campaign" | null> = {
  ADVERTISER_CASH: "user",
  CAMPAIGN_ESCROW: "campaign",
  CLIPPER_HOLDING: "user",
  CLIPPER_AVAILABLE: "user",
  PAYOUTS_PENDING: "user",
  PLATFORM_REVENUE: null,
  EXTERNAL: null,
};

export function validateAccountRef(ref: AccountRef): void {
  const isSystem = SYSTEM_ACCOUNTS.has(ref.type);
  if (isSystem && ref.ownerId) {
    throw new LedgerValidationError(`La cuenta ${ref.type} es del sistema y no lleva dueño`);
  }
  if (!isSystem && !ref.ownerId) {
    throw new LedgerValidationError(`La cuenta ${ref.type} requiere un dueño (ownerId)`);
  }
  if (ref.ownerId && ref.ownerId.includes(":")) {
    throw new LedgerValidationError("ownerId no puede contener ':'");
  }
}

/** Clave única y legible: "CAMPAIGN_ESCROW:<campaignId>" o "PLATFORM_REVENUE". */
export function accountKey(ref: AccountRef): string {
  validateAccountRef(ref);
  return ref.ownerId ? `${ref.type}:${ref.ownerId}` : ref.type;
}

// Atajos legibles para las operaciones de dominio.
export const accounts = {
  external: (): AccountRef => ({ type: "EXTERNAL" }),
  platformRevenue: (): AccountRef => ({ type: "PLATFORM_REVENUE" }),
  advertiserCash: (userId: string): AccountRef => ({ type: "ADVERTISER_CASH", ownerId: userId }),
  campaignEscrow: (campaignId: string): AccountRef => ({
    type: "CAMPAIGN_ESCROW",
    ownerId: campaignId,
  }),
  clipperHolding: (userId: string): AccountRef => ({ type: "CLIPPER_HOLDING", ownerId: userId }),
  clipperAvailable: (userId: string): AccountRef => ({
    type: "CLIPPER_AVAILABLE",
    ownerId: userId,
  }),
  payoutsPending: (userId: string): AccountRef => ({ type: "PAYOUTS_PENDING", ownerId: userId }),
};
