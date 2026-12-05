import type { ApplicationStatus, CampaignStatus } from "@prisma/client";

/**
 * Reglas de los mensajes entre anunciantes y cliperos.
 *
 * Cada conversación es sobre UNA campaña, entre su anunciante y un clipero:
 *  - El clipero puede escribir sobre una campaña que puede ver (activa, pausada o terminada).
 *    Si es confidencial, primero debe postularse; si lo rechazan, ya no puede escribir.
 *  - El anunciante puede escribir a un clipero que envió clips o se postuló a su campaña.
 *  - Nunca se muestra el correo de nadie; en campañas confidenciales el clipero no admitido
 *    ve "Anunciante confidencial" y el título público.
 */

export const MESSAGE_MAX_LENGTH = 2000;

/** Campañas sobre las que se puede conversar (las que los cliperos ven). */
export const CHAT_CAMPAIGN_STATUSES: readonly CampaignStatus[] = ["ACTIVE", "PAUSED", "COMPLETED"];

export function clipperCanMessage(input: {
  campaignStatus: CampaignStatus;
  confidential: boolean;
  applicationStatus: ApplicationStatus | null;
}): boolean {
  if (!CHAT_CAMPAIGN_STATUSES.includes(input.campaignStatus)) return false;
  if (!input.confidential) return true;
  return input.applicationStatus === "PENDING" || input.applicationStatus === "APPROVED";
}

export function advertiserCanStart(input: { hasSubmission: boolean; hasApplication: boolean }) {
  return input.hasSubmission || input.hasApplication;
}

/**
 * Limpia el texto de un mensaje: quita caracteres de control (deja saltos de línea),
 * recorta espacios y junta más de 2 líneas vacías seguidas. Devuelve null si queda vacío
 * o si es demasiado largo.
 */
export function normalizeMessageBody(raw: string): string | null {
  const text = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text || text.length > MESSAGE_MAX_LENGTH) return null;
  return text;
}

/** Vista previa de una línea para la bandeja de entrada. */
export function messagePreview(body: string, max = 90): string {
  const line = body.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
