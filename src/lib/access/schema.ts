import { z } from "zod";
import { emailSchema } from "@/lib/validation/auth";
import {
  ADVERTISER_TYPE_VALUES,
  COUNTRY_CODES,
  MAX_NICHES,
  MIN_AGE,
  NICHES,
  SOCIAL_NETWORKS,
} from "./options";

/**
 * Validación del registro (solicitud de acceso). Se usa igual en el navegador y en la
 * server action; el servidor siempre vuelve a validar.
 */

const HANDLE_RE = /^[A-Za-z0-9._]{2,30}$/;

/**
 * "@usuario", "usuario" o un enlace de perfil ("https://www.tiktok.com/@usuario") → "usuario".
 * Devuelve null si no se puede leer un @ válido.
 */
export function normalizeHandle(raw: string): string | null {
  let v = raw.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v) || /\.(com|tv|be)\//i.test(v)) {
    try {
      const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      const first = u.pathname.split("/").filter(Boolean)[0] ?? "";
      v = first;
    } catch {
      return null;
    }
  }
  v = v.replace(/^@+/, "");
  return HANDLE_RE.test(v) ? v : null;
}

const handle = (label: string) =>
  z
    .string()
    .trim()
    .max(200)
    .transform((v, ctx) => {
      const h = normalizeHandle(v);
      if (!h) {
        ctx.addIssue({ code: "custom", message: `Escribe un @ de ${label} válido` });
        return z.NEVER;
      }
      return h;
    });

const optionalHandle = (label: string) =>
  z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v, ctx) => {
      if (!v) return undefined;
      const h = normalizeHandle(v);
      if (!h) {
        ctx.addIssue({ code: "custom", message: `Escribe un @ de ${label} válido` });
        return z.NEVER;
      }
      return h;
    });

const socialsSchema = z
  .object(
    Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n.key, optionalHandle(n.label)])) as Record<
      (typeof SOCIAL_NETWORKS)[number]["key"],
      ReturnType<typeof optionalHandle>
    >,
  )
  .partial()
  .default({})
  .transform((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v)));

/** Fecha (día, mes, año) real y edad mínima, calculada contra `today`. */
export function parseBirthDate(
  d: number,
  m: number,
  y: number,
  today: Date = new Date(),
): { ok: true; date: Date } | { ok: false; message: string } {
  if (![d, m, y].every(Number.isInteger)) return { ok: false, message: "Fecha inválida" };
  if (!d || !m || !y) return { ok: false, message: "Escribe tu fecha de nacimiento completa" };
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return { ok: false, message: "Esa fecha no existe" };
  }
  const t = { y: today.getUTCFullYear(), m: today.getUTCMonth() + 1, d: today.getUTCDate() };
  let age = t.y - y;
  if (t.m < m || (t.m === m && t.d < d)) age -= 1;
  if (age < MIN_AGE) return { ok: false, message: `Debes ser mayor de ${MIN_AGE} años` };
  if (age > 100) return { ok: false, message: "Revisa el año de nacimiento" };
  return { ok: true, date };
}

const nameSchema = z
  .string({ error: "Escribe tu nombre" })
  .trim()
  .min(2, { error: "Escribe tu nombre (mínimo 2 caracteres)" })
  .max(80, { error: "Máximo 80 caracteres" })
  .refine((v) => !/[<>]/.test(v), { error: "El nombre no puede tener < ni >" });

const acceptTerms = z.literal(true, { error: "Debes aceptar para continuar" });

const clipperSchema = z.object({
  role: z.literal("CLIPPER"),
  name: nameSchema,
  niches: z
    .array(z.enum(NICHES))
    .max(MAX_NICHES, { error: `Elige hasta ${MAX_NICHES} temas` })
    .default([])
    .transform((n) => Array.from(new Set(n))),
  tiktokHandle: handle("TikTok"),
  socials: socialsSchema,
  birthDay: z.coerce.number({ error: "Día inválido" }).int(),
  birthMonth: z.coerce.number({ error: "Mes inválido" }).int(),
  birthYear: z.coerce.number({ error: "Año inválido" }).int(),
  birthCountry: z.enum(COUNTRY_CODES, { error: "Elige tu país" }),
  acceptTerms,
});

const advertiserSchema = z.object({
  role: z.literal("ADVERTISER"),
  name: nameSchema,
  vertical: z.enum(ADVERTISER_TYPE_VALUES, { error: "Elige tu tipo de anunciante" }),
  companyName: z
    .string({ error: "Escribe el nombre de tu marca o proyecto" })
    .trim()
    .min(2, { error: "Escribe el nombre de tu marca o proyecto" })
    .max(120, { error: "Máximo 120 caracteres" })
    .refine((v) => !/[<>]/.test(v), { error: "No uses < ni >" }),
  sector: z
    .string({ error: "Elige o escribe tu sector" })
    .trim()
    .min(2, { error: "Elige o escribe tu sector" })
    .max(60, { error: "Máximo 60 caracteres" })
    .refine((v) => !/[<>]/.test(v), { error: "No uses < ni >" }),
  pitch: z
    .string()
    .trim()
    .max(200, { error: "Máximo 200 caracteres" })
    .refine((v) => !/[<>]/.test(v), { error: "No uses < ni >" })
    .optional()
    .transform((v) => v || undefined),
  socials: socialsSchema.default({}),
  tiktokHandle: optionalHandle("TikTok"),
  acceptTerms,
});

const roleSchema = z.discriminatedUnion("role", [clipperSchema, advertiserSchema], {
  error: "Elige cómo vienes: clipero o anunciante",
});

/** Registro público (beta): el correo lo escribe la persona. */
export function accessRequestSchema(today: Date = new Date()) {
  return z
    .intersection(z.object({ email: emailSchema }), roleSchema)
    .superRefine((v, ctx) => {
      if (v.role !== "CLIPPER") return;
      const r = parseBirthDate(v.birthDay, v.birthMonth, v.birthYear, today);
      if (!r.ok) ctx.addIssue({ code: "custom", path: ["birthDate"], message: r.message });
    })
    .transform((v) => {
      if (v.role !== "CLIPPER") return v;
      const r = parseBirthDate(v.birthDay, v.birthMonth, v.birthYear, today);
      return { ...v, birthDate: r.ok ? r.date : new Date(NaN) };
    });
}

export type AccessRequestInput = z.output<ReturnType<typeof accessRequestSchema>>;

/** Convierte el FormData del registro en un objeto plano para Zod. */
export function accessFormToObject(fd: FormData) {
  const str = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : undefined;
  };
  const socials = Object.fromEntries(
    SOCIAL_NETWORKS.map((n) => [n.key, str(`social_${n.key}`) || undefined]),
  );
  return {
    email: str("email"),
    role: str("role"),
    name: str("name"),
    niches: fd.getAll("niches").filter((v): v is string => typeof v === "string"),
    tiktokHandle: str("tiktokHandle") || undefined,
    socials,
    birthDay: str("birthDay"),
    birthMonth: str("birthMonth"),
    birthYear: str("birthYear"),
    birthCountry: str("birthCountry"),
    vertical: str("vertical"),
    companyName: str("companyName"),
    sector: str("sector"),
    pitch: str("pitch") || undefined,
    acceptTerms: fd.get("acceptTerms") === "on" || fd.get("acceptTerms") === "true",
  };
}
