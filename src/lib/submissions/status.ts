import type { SubmissionStatus } from "@prisma/client";

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  PENDING_AI: "Analizando",
  PENDING_REVIEW: "En revisión",
  FLAGGED: "En revisión",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
};

/** Etiqueta para el admin: distingue los marcados como posible contenido político. */
export const SUBMISSION_ADMIN_LABELS: Record<SubmissionStatus, string> = {
  ...SUBMISSION_STATUS_LABELS,
  FLAGGED: "Marcado: posible político",
};

export const SUBMISSION_STATUS_TONE: Record<
  SubmissionStatus,
  "neutral" | "warning" | "success" | "muted" | "danger"
> = {
  PENDING_AI: "neutral",
  PENDING_REVIEW: "warning",
  FLAGGED: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};
