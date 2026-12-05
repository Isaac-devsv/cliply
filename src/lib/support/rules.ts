import type { TicketCategory, TicketStatus } from "@prisma/client";
import { z } from "zod";

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  PAYMENTS: "Pagos",
  CAMPAIGNS: "Campañas",
  ACCOUNT: "Cuenta",
  TECHNICAL: "Técnico",
  OTHER: "Otro",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: "Abierto",
  RESOLVED: "Resuelto",
};

export const TICKET_SUBJECT_MAX = 120;
export const TICKET_BODY_MAX = 4000;

export const newTicketSchema = z.object({
  category: z.enum(["PAYMENTS", "CAMPAIGNS", "ACCOUNT", "TECHNICAL", "OTHER"], {
    error: "Selecciona una categoría",
  }),
  subject: z
    .string()
    .trim()
    .min(4, "Describe el problema en al menos 4 caracteres")
    .max(TICKET_SUBJECT_MAX, `Máximo ${TICKET_SUBJECT_MAX} caracteres`),
  body: z
    .string()
    .trim()
    .min(10, "Cuéntanos un poco más (mínimo 10 caracteres)")
    .max(TICKET_BODY_MAX, `Máximo ${TICKET_BODY_MAX} caracteres`),
});

export const ticketReplySchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Escribe un mensaje")
    .max(TICKET_BODY_MAX, `Máximo ${TICKET_BODY_MAX} caracteres`),
});
