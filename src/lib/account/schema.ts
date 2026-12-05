import { z } from "zod";

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Escribe al menos 2 caracteres")
    .max(60, "Máximo 60 caracteres")
    .regex(/^[^<>]*$/, "No uses los caracteres < o >"),
  bio: z
    .string()
    .trim()
    .max(280, "Máximo 280 caracteres")
    .regex(/^[^<>]*$/, "No uses los caracteres < o >")
    .transform((v) => (v.length ? v : null)),
});

export const privacySchema = z
  .object({
    showInRanking: z.boolean().optional(),
    campaignEmails: z.boolean().optional(),
  })
  .refine((v) => v.showInRanking !== undefined || v.campaignEmails !== undefined);

export const deletionSchema = z.object({
  confirm: z.literal("ELIMINAR", { error: "Escribe ELIMINAR para confirmar" }),
  reason: z.string().trim().max(500).optional(),
});
