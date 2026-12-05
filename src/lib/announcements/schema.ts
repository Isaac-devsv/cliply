import { z } from "zod";

export const ANNOUNCEMENT_AUDIENCES = ["ALL", "CLIPPER", "ADVERTISER"] as const;
export const AUDIENCE_LABELS: Record<(typeof ANNOUNCEMENT_AUDIENCES)[number], string> = {
  ALL: "Todos",
  CLIPPER: "Cliperos",
  ADVERTISER: "Anunciantes",
};

export const announcementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { error: "Escribe un título de al menos 3 caracteres" })
    .max(120, { error: "Máximo 120 caracteres" }),
  body: z
    .string()
    .trim()
    .min(3, { error: "Escribe el anuncio" })
    .max(4000, { error: "Máximo 4,000 caracteres" }),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES, { error: "Elige a quién va dirigido" }),
  pinned: z.boolean(),
});
export type AnnouncementInput = z.infer<typeof announcementSchema>;
