import { z } from "zod";

export const emailSchema = z
  .string({ error: "Escribe tu correo" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Escribe un correo válido" }));

export const signInSchema = z.object({
  email: emailSchema,
  callbackUrl: z.string().optional(),
});

export const VERTICALS = [
  "STREAMER",
  "PODCASTER",
  "INFLUENCER",
  "ARTIST",
  "BRAND",
  "SME",
  "COMPANY",
  "EVENT",
  "PUBLIC_FIGURE",
  "OTHER",
  "AGENCY",
  "GOVERNMENT",
  "POLITICAL",
] as const;

export const VERTICAL_LABELS: Record<(typeof VERTICALS)[number], string> = {
  STREAMER: "Streamer",
  PODCASTER: "Podcaster",
  INFLUENCER: "Influencer",
  ARTIST: "Artista o músico",
  BRAND: "Marca",
  SME: "PYME",
  COMPANY: "Empresa",
  EVENT: "Evento",
  PUBLIC_FIGURE: "Figura pública",
  OTHER: "Otro",
  AGENCY: "Agencia",
  GOVERNMENT: "Gobierno / Sector público",
  POLITICAL: "Campaña electoral / partido",
};

/** Tipos que solo puede usar en una campaña un anunciante aprobado de ese mismo tipo. */
export const RESTRICTED_VERTICALS = ["GOVERNMENT", "POLITICAL"] as const;

/** Roles que un usuario puede elegirse a sí mismo. ADMIN nunca es autoasignable. */
export const selfAssignableRole = z.enum(["ADVERTISER", "CLIPPER"]);
