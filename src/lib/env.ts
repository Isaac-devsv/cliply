import "server-only";
import { z } from "zod";

const boolish = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || v === "true" || v === "1");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  APP_URL: z.url().default("http://localhost:3000"),

  AUTH_SECRET: z.string().min(16),
  AUTH_GOOGLE_ID: z.string().optional().default(""),
  AUTH_GOOGLE_SECRET: z.string().optional().default(""),
  EMAIL_SERVER: z.string().default("smtp://localhost:1025"),
  EMAIL_FROM: z.string().default("Cliply <no-responder@cliply.local>"),
  ENABLE_DEV_LOGIN: boolish.default(false),
  ADMIN_EMAILS: z.string().default(""),
  /** Beta cerrada: solo entran personas admitidas por el admin (registro = solicitud). */
  BETA_MODE: boolish.default(true),
  /** Correo de soporte que se muestra a los usuarios. */
  SUPPORT_EMAIL: z.string().default("soporte@cliply.local"),

  ENCRYPTION_KEY: z.string().optional().default(""),

  TIKTOK_MODE: z.enum(["mock", "live"]).default("mock"),
  TIKTOK_CLIENT_KEY: z.string().optional().default(""),
  TIKTOK_CLIENT_SECRET: z.string().optional().default(""),
  TIKTOK_REDIRECT_URI: z.string().optional().default(""),
  TIKTOK_SCOPES: z.string().default("user.info.basic,user.info.profile,user.info.stats,video.list"),

  ANTHROPIC_API_KEY: z.string().optional().default(""),
  /** GIFs en los chats (API gratuita de GIPHY). Sin clave, el selector de GIFs se oculta. */
  GIPHY_API_KEY: z.string().optional().default(""),
  ANTHROPIC_MODEL: z.string().default("claude-opus-5-5"),

  PAYMENT_PROVIDER: z.enum(["manual", "wompi"]).default("manual"),
  MANUAL_BANK_NAME: z.string().default("Banco (configurar MANUAL_BANK_NAME)"),
  MANUAL_BANK_ACCOUNT_HOLDER: z.string().default("Cliply S.A. de C.V."),
  MANUAL_BANK_ACCOUNT_NUMBER: z.string().default("(configurar MANUAL_BANK_ACCOUNT_NUMBER)"),
  MANUAL_BANK_ACCOUNT_TYPE: z.string().default("Cuenta corriente"),
  WOMPI_APP_ID: z.string().optional().default(""),
  WOMPI_API_SECRET: z.string().optional().default(""),

  UPLOAD_DIR: z.string().default("storage"),
  STORAGE_DRIVER: z.enum(["fs", "db"]).default("fs"),

  HOLD_DAYS: z.coerce.number().int().min(0).default(7),
  MIN_PAYOUT_CENTS: z.coerce.number().int().min(0).default(2000),
  SNAPSHOT_INTERVAL_HOURS: z.coerce.number().int().min(1).default(6),

  CRON_SECRET: z.string().optional().default(""),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // No imprimimos valores, solo qué variables fallan.
  const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(`Variables de entorno inválidas: ${fields}`);
}

export const env = parsed.data;

/** El login de desarrollo nunca se habilita en producción. */
export const devLoginEnabled = env.ENABLE_DEV_LOGIN && env.NODE_ENV !== "production";
export const betaMode = env.BETA_MODE;
export const googleEnabled = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

export const adminEmails = env.ADMIN_EMAILS.split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
