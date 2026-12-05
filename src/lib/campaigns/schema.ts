import { z } from "zod";
import { daysBetweenLocalDates, parseLocalDate, todayLocalInput } from "@/lib/dates";
import { VERTICALS } from "@/lib/validation/auth";

/**
 * Validación de campañas. Se usa igual en el asistente (cliente) y en las server actions:
 * el servidor nunca confía en la validación del navegador.
 */

export const CAMPAIGN_LIMITS = {
  budgetMinCents: 2_500, // US$ 25
  budgetMaxCents: 10_000_000, // US$ 100,000
  cpmMinCents: 50, // US$ 0.50 por mil vistas
  cpmMaxCents: 5_000, // US$ 50 por mil vistas
  maxAssets: 10,
  maxHashtags: 10,
  maxDurationDays: 90,
  maxMinFollowers: 10_000_000,
} as const;

export const DEFAULT_CLIPPER_SHARE_BPS = 7_500;

const HASHTAG_RE = /^#[\p{L}\p{N}_]{1,50}$/u;

/** "Cliply", "#cliply", " #Cliply " → "#cliply" (minúsculas, con #). */
export function normalizeHashtag(raw: string): string {
  const t = raw.trim().replace(/^#+/, "");
  return `#${t}`.toLowerCase();
}

/** Separa un texto libre ("#a, b #c") en hashtags normalizados y sin repetidos. */
export function splitHashtags(text: string): string[] {
  const parts = text
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter((p) => p.replace(/^#+/, "").length > 0)
    .map(normalizeHashtag);
  return Array.from(new Set(parts));
}

const cents = (label: string, min: number, max: number) =>
  z
    .number({ error: `Escribe ${label}` })
    .int({ error: `${label} debe estar en centavos enteros` })
    .min(min, { error: `${label} es demasiado bajo` })
    .max(max, { error: `${label} es demasiado alto` });

const httpsUrl = z
  .string()
  .trim()
  .max(500, { error: "El enlace es demasiado largo" })
  .refine(
    (v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" && u.hostname.includes(".");
      } catch {
        return false;
      }
    },
    { error: "Usa un enlace https:// válido (Google Drive, Dropbox, YouTube…)" },
  );

// ─── Brief (lo genera la IA y el anunciante lo edita) ─────────────

export const briefSchema = z.object({
  summary: z.string().trim().min(10, { error: "El resumen es muy corto" }).max(800),
  hooks: z
    .array(z.string().trim().min(3).max(200))
    .min(3, { error: "Incluye al menos 3 ideas de gancho" })
    .max(5, { error: "Máximo 5 ideas de gancho" }),
  tone: z.string().trim().min(2, { error: "Describe el tono" }).max(200),
  hashtags: z
    .array(z.string().regex(HASHTAG_RE, { error: "Hashtag inválido" }))
    .max(CAMPAIGN_LIMITS.maxHashtags),
  avoid: z.array(z.string().trim().min(2).max(200)).max(8),
  durationSeconds: z
    .object({
      min: z.number().int().min(5).max(180),
      max: z.number().int().min(5).max(180),
    })
    .refine((d) => d.max >= d.min, { error: "La duración máxima debe ser mayor que la mínima" }),
  suggestedCpmCents: z
    .number()
    .int()
    .min(CAMPAIGN_LIMITS.cpmMinCents)
    .max(CAMPAIGN_LIMITS.cpmMaxCents),
  cpmRange: z
    .object({
      minCents: z.number().int().min(CAMPAIGN_LIMITS.cpmMinCents).max(CAMPAIGN_LIMITS.cpmMaxCents),
      maxCents: z.number().int().min(CAMPAIGN_LIMITS.cpmMinCents).max(CAMPAIGN_LIMITS.cpmMaxCents),
    })
    .refine((r) => r.maxCents >= r.minCents, { error: "Rango de CPM inválido" }),
  /** La IA cree que el objetivo podría ser político/electoral (solo advertencia). */
  politicalRisk: z.boolean().default(false),
  source: z.enum(["ai", "template"]).default("template"),
});
export type CampaignBrief = z.infer<typeof briefSchema>;

// ─── Entrada para generar el brief ────────────────────────────────

export const briefRequestSchema = z.object({
  title: z.string().trim().min(5, { error: "Escribe un título (mín. 5 caracteres)" }).max(80),
  objective: z
    .string()
    .trim()
    .min(10, { error: "Describe el objetivo (mín. 10 caracteres)" })
    .max(200),
  description: z.string().trim().min(20, { error: "Cuéntanos más (mín. 20 caracteres)" }).max(2000),
  vertical: z.enum(VERTICALS, { error: "Elige el tipo de anunciante" }),
  rules: z.string().trim().max(2000).default(""),
});
export type BriefRequest = z.infer<typeof briefRequestSchema>;

// ─── Campaña completa ─────────────────────────────────────────────

export const campaignIntentSchema = z.enum(["draft", "submit"]);
export type CampaignIntent = z.infer<typeof campaignIntentSchema>;

const baseCampaignSchema = briefRequestSchema.extend({
  sourceAssets: z
    .array(httpsUrl)
    .min(1, { error: "Agrega al menos un enlace al material fuente" })
    .max(CAMPAIGN_LIMITS.maxAssets, { error: `Máximo ${CAMPAIGN_LIMITS.maxAssets} enlaces` }),
  hashtags: z
    .array(
      z
        .string()
        .transform(normalizeHashtag)
        .pipe(z.string().regex(HASHTAG_RE, { error: "Hashtag inválido: usa letras, números o _" })),
    )
    .max(CAMPAIGN_LIMITS.maxHashtags, { error: `Máximo ${CAMPAIGN_LIMITS.maxHashtags} hashtags` })
    .transform((tags) => Array.from(new Set(tags))),
  budgetCents: cents(
    "El presupuesto",
    CAMPAIGN_LIMITS.budgetMinCents,
    CAMPAIGN_LIMITS.budgetMaxCents,
  ),
  cpmCents: cents("El CPM", CAMPAIGN_LIMITS.cpmMinCents, CAMPAIGN_LIMITS.cpmMaxCents),
  perClipCapCents: cents(
    "El tope por clip",
    CAMPAIGN_LIMITS.cpmMinCents,
    CAMPAIGN_LIMITS.budgetMaxCents,
  ),
  minFollowers: z
    .number({ error: "Escribe un número" })
    .int({ error: "Debe ser un número entero" })
    .min(0, { error: "No puede ser negativo" })
    .max(CAMPAIGN_LIMITS.maxMinFollowers, { error: "Demasiado alto" }),
  startDate: z.string().refine((v) => parseLocalDate(v) !== null, { error: "Fecha inválida" }),
  endDate: z.string().refine((v) => parseLocalDate(v) !== null, { error: "Fecha inválida" }),
  notPoliticalDeclaration: z.boolean(),
  /** Solo anunciantes políticos aprobados: declaran el contenido político en vez de negarlo. */
  politicalAck: z.boolean().default(false),
  aiBrief: briefSchema.nullable(),
  /** Confidencial: los cliperos solo ven publicTitle/publicBrief hasta que los admites. */
  confidential: z.boolean().default(false),
  publicTitle: z.string().trim().max(80, { error: "Máximo 80 caracteres" }).default(""),
  publicBrief: z.string().trim().max(600, { error: "Máximo 600 caracteres" }).default(""),
  /** Pide al equipo de Cliply un chat de campaña en la comunidad. */
  communityChat: z.boolean().default(false),
});

export type CampaignSchemaOptions = {
  /** El anunciante es de tipo Campaña electoral/partido (aprobado por el admin). */
  political?: boolean;
};

/**
 * Esquema de la campaña. `today` se inyecta para poder testear sin depender del reloj.
 * Con intent "submit" la declaración de contenido no político es obligatoria.
 */
export function campaignInputSchema(
  intent: CampaignIntent,
  today: string = todayLocalInput(),
  opts: CampaignSchemaOptions = {},
) {
  return baseCampaignSchema.superRefine((v, ctx) => {
    if (v.confidential) {
      if (v.publicTitle.length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["publicTitle"],
          message: "Escribe un título público (mín. 5 caracteres) que no revele la marca",
        });
      }
      if (v.publicBrief.length < 20) {
        ctx.addIssue({
          code: "custom",
          path: ["publicBrief"],
          message: "Describe la campaña sin detalles sensibles (mín. 20 caracteres)",
        });
      }
    }
    if (v.perClipCapCents > v.budgetCents) {
      ctx.addIssue({
        code: "custom",
        path: ["perClipCapCents"],
        message: "El tope por clip no puede ser mayor que el presupuesto",
      });
    }
    if (v.perClipCapCents < v.cpmCents) {
      ctx.addIssue({
        code: "custom",
        path: ["perClipCapCents"],
        message: "El tope por clip debe cubrir al menos 1,000 vistas (≥ CPM)",
      });
    }
    if (parseLocalDate(v.startDate) && parseLocalDate(v.endDate)) {
      if (v.startDate < today) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "La fecha de inicio no puede estar en el pasado",
        });
      }
      const days = daysBetweenLocalDates(v.startDate, v.endDate);
      if (days < 0) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "La fecha de cierre debe ser posterior al inicio",
        });
      } else if (days + 1 > CAMPAIGN_LIMITS.maxDurationDays) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: `La campaña puede durar como máximo ${CAMPAIGN_LIMITS.maxDurationDays} días`,
        });
      }
    }
    if (intent === "submit" && opts.political && !v.politicalAck) {
      ctx.addIssue({
        code: "custom",
        path: ["politicalAck"],
        message: "Debes aceptar las condiciones para campañas políticas",
      });
    }
    if (intent === "submit" && !opts.political && !v.notPoliticalDeclaration) {
      ctx.addIssue({
        code: "custom",
        path: ["notPoliticalDeclaration"],
        message: "Debes confirmar que la campaña no es contenido político ni electoral",
      });
    }
  });
}
export type CampaignInput = z.output<ReturnType<typeof campaignInputSchema>>;
export type CampaignFormValues = z.input<ReturnType<typeof campaignInputSchema>>;

/** Pasos del asistente y los campos que valida cada uno. */
export const WIZARD_STEPS = [
  {
    id: "objetivo",
    label: "Objetivo",
    fields: ["title", "objective", "description", "vertical", "publicTitle", "publicBrief"],
  },
  { id: "material", label: "Material", fields: ["sourceAssets", "rules", "hashtags"] },
  { id: "brief", label: "Brief con IA", fields: ["aiBrief"] },
  {
    id: "presupuesto",
    label: "Presupuesto",
    fields: ["budgetCents", "cpmCents", "perClipCapCents", "minFollowers", "startDate", "endDate"],
  },
  { id: "declaracion", label: "Declaración", fields: ["notPoliticalDeclaration", "politicalAck"] },
  { id: "revision", label: "Revisión", fields: [] },
] as const satisfies readonly { id: string; label: string; fields: readonly string[] }[];
