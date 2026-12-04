import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";

let client: Anthropic | null | undefined;

/**
 * Cliente de Anthropic o null si no hay ANTHROPIC_API_KEY (el flujo sigue con plantillas
 * y revisión humana). Timeout corto: la UI espera la respuesta.
 */
export function getAnthropic(): Anthropic | null {
  if (client !== undefined) return client;
  client = env.ANTHROPIC_API_KEY
    ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 })
    : null;
  return client;
}

export const aiModel = () => env.ANTHROPIC_MODEL;

/** Describe un error de la IA sin incluir contenido del usuario ni credenciales. */
export function describeAiError(e: unknown): string {
  if (e instanceof Anthropic.APIError) return `APIError ${e.status ?? "?"}`;
  if (e instanceof Error) return e.name;
  return "unknown";
}
