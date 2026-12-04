import "server-only";
import { AuthError } from "@/lib/auth/guards";
import { ZodError } from "zod";
import { DomainError } from "@/lib/errors";
import type { ActionState } from "./types";

/** Convierte errores conocidos en un ActionState; los demás se registran y se ocultan. */
export function toActionError(e: unknown, context: string): ActionState {
  if (e instanceof DomainError || e instanceof AuthError) return { ok: false, message: e.message };
  if (e instanceof ZodError) return { ok: false, message: "Datos inválidos." };
  console.error(`[${context}]`, e instanceof Error ? e.name : "error");
  return { ok: false, message: "Ocurrió un error inesperado. Intenta de nuevo." };
}
