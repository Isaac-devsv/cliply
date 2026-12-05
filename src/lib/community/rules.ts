import type { ChannelKind } from "@prisma/client";
import { formatDate } from "@/lib/dates";
import { applyBps, formatUSD } from "@/lib/money";

/** Canales fijos (creados por la migración). */
export const CHANNEL_IDS = {
  CAMPAIGN_FEED: "chan_campaign_feed",
  GENERAL: "chan_general",
  NEWCOMERS: "chan_newcomers",
} as const;

export const BOT_NAME = "Cliply Bot";
export const CHANNEL_MESSAGE_MAX = 2000;
/** Mensajes que se muestran al abrir un canal. */
export const CHANNEL_PAGE = 100;

export type CommunityRole = "CLIPPER" | "ADVERTISER" | "ADMIN";

/** Mensaje que se envía en nombre de quien entra por primera vez a "Hola, soy nuevo". */
export const NEWCOMER_GREETING = "¡Hola, soy nuevo! 👋";

/** Respuesta del bot a cada recién llegado. [texto](/ruta) se muestra como enlace interno. */
export const NEWCOMER_WELCOME = [
  "¡Bienvenid@! 👋",
  "",
  "🎓 Sé un profesional en clipear, acá ➡️ [Aprende a clipear](/clipero/aprende).",
  "",
  "⚠️ Además, tenemos mentorías gratuitas todos los viernes, especialmente enfocadas en los nuevos.",
].join("\n");

/** Quién ve un canal. Los generales son de cliperos; los de campaña, de su comunidad. */
export function canSeeChannel(input: {
  kind: ChannelKind;
  role: CommunityRole;
  userId: string;
  campaign?: { advertiserId: string; confidential: boolean } | null;
  admittedToCampaign?: boolean;
}): boolean {
  if (input.role === "ADMIN") return true;
  if (input.kind !== "CAMPAIGN") return input.role === "CLIPPER";
  if (!input.campaign) return false;
  if (input.role === "ADVERTISER") return input.campaign.advertiserId === input.userId;
  return !input.campaign.confidential || !!input.admittedToCampaign;
}

/** Quién escribe: nadie en canales cerrados; en solo lectura, solo admins (y el bot). */
export function canWriteChannel(input: {
  readOnly: boolean;
  archived: boolean;
  role: CommunityRole;
}): boolean {
  if (input.role === "ADMIN") return !input.archived;
  return !input.readOnly && !input.archived;
}

/** Texto del bot en "Anuncios de campaña". Las confidenciales muestran solo su cara pública. */
export function campaignAnnouncementText(c: {
  title: string;
  confidential: boolean;
  publicTitle: string | null;
  cpmCents: number;
  clipperShareBps: number;
  perClipCapCents: number;
  endsAt: Date;
}): string {
  const title = c.confidential ? (c.publicTitle ?? "Campaña confidencial") : c.title;
  return [
    "‼️ ¡ATENCIÓN, CLIPEROS! ‼️",
    "",
    `Nueva campaña: ${title}`,
    `💰 ${formatUSD(applyBps(c.cpmCents, c.clipperShareBps))} por cada 1,000 vistas verificadas`,
    `🎯 Tope por clip: ${formatUSD(applyBps(c.perClipCapCents, c.clipperShareBps))}`,
    `📅 Cierra el ${formatDate(c.endsAt)}`,
    ...(c.confidential ? ["", "🔒 Campaña confidencial: postúlate para ver el brief completo."] : []),
  ].join("\n");
}

const LINK_RE = /\[([^\]\n]{1,60})\]\((\/[a-z0-9/_-]{1,80})\)/g;

/** Parte un texto del bot en trozos de texto y enlaces internos. */
export function botSegments(text: string): ({ text: string } | { text: string; href: string })[] {
  const out: ({ text: string } | { text: string; href: string })[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1]!, href: m[2]! });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
