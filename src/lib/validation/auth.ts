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
};

/** Roles que un usuario puede elegirse a sí mismo. ADMIN nunca es autoasignable. */
export const selfAssignableRole = z.enum(["ADVERTISER", "CLIPPER"]);

export const onboardingSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: "Escribe tu nombre (mínimo 2 caracteres)" })
      .max(80, { error: "Máximo 80 caracteres" }),
    roles: z.array(selfAssignableRole).min(1, { error: "Elige al menos un rol" }),
    companyName: z.string().trim().max(120, { error: "Máximo 120 caracteres" }).optional(),
    vertical: z.enum(VERTICALS).optional(),
    taxId: z.string().trim().max(30, { error: "Máximo 30 caracteres" }).optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.roles.includes("ADVERTISER")) return;
    if (!v.companyName || v.companyName.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["companyName"],
        message: "Escribe el nombre de tu marca, empresa o proyecto",
      });
    }
    if (!v.vertical) {
      ctx.addIssue({
        code: "custom",
        path: ["vertical"],
        message: "Elige qué tipo de anunciante eres",
      });
    }
  });

export type OnboardingInput = z.infer<typeof onboardingSchema>;
