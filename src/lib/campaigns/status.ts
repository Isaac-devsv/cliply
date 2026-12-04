import type { CampaignStatus, DepositStatus } from "@prisma/client";

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: "Borrador",
  PENDING_FUNDING: "Pendiente de fondeo",
  ACTIVE: "Activa",
  PAUSED: "Pausada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
};

export const CAMPAIGN_STATUS_TONE: Record<
  CampaignStatus,
  "neutral" | "warning" | "success" | "muted" | "danger"
> = {
  DRAFT: "neutral",
  PENDING_FUNDING: "warning",
  ACTIVE: "success",
  PAUSED: "muted",
  COMPLETED: "muted",
  CANCELLED: "danger",
};

export const DEPOSIT_STATUS_LABELS: Record<DepositStatus, string> = {
  PENDING: "En revisión",
  CONFIRMED: "Confirmado",
  FAILED: "Rechazado",
};

/**
 * Transiciones permitidas. ACTIVE solo se alcanza al confirmar un depósito (admin).
 * Cerrar (COMPLETED) o cancelar una campaña con escrow devuelve el saldo al anunciante.
 */
const TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  DRAFT: ["PENDING_FUNDING", "CANCELLED"],
  PENDING_FUNDING: ["DRAFT", "ACTIVE", "CANCELLED"],
  ACTIVE: ["PAUSED", "COMPLETED", "CANCELLED"],
  PAUSED: ["ACTIVE", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: CampaignStatus, to: CampaignStatus): boolean {
  return from === to || TRANSITIONS[from].includes(to);
}

/** Solo se editan campañas sin dinero y sin un comprobante en revisión. */
export function isEditable(status: CampaignStatus, hasPendingDeposit: boolean): boolean {
  return (status === "DRAFT" || status === "PENDING_FUNDING") && !hasPendingDeposit;
}

/** Referencia que el anunciante pone como concepto de la transferencia. */
export function campaignReference(campaignId: string): string {
  return `CLP-${campaignId.slice(-8).toUpperCase()}`;
}
