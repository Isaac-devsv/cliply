import type { Vertical } from "@prisma/client";

/**
 * Opciones del registro (beta y, más adelante, registro abierto). Listas cerradas: el
 * servidor valida contra ellas, nunca acepta valores libres donde hay una lista.
 */

export type AdvertiserTypeOption = {
  value: Vertical;
  label: string;
  icon:
    | "music"
    | "sparkles"
    | "radio"
    | "mic"
    | "building"
    | "briefcase"
    | "landmark"
    | "vote"
    | "help";
  /** Pasa por revisión manual del admin aun con la plataforma abierta. */
  review: boolean;
};

export const ADVERTISER_TYPES: readonly AdvertiserTypeOption[] = [
  { value: "ARTIST", label: "Artista / Sello musical", icon: "music", review: false },
  { value: "INFLUENCER", label: "Influencer / Creador", icon: "sparkles", review: false },
  { value: "STREAMER", label: "Streamer", icon: "radio", review: false },
  { value: "PODCASTER", label: "Podcaster", icon: "mic", review: false },
  { value: "BRAND", label: "Marca / Empresa", icon: "building", review: false },
  { value: "AGENCY", label: "Agencia", icon: "briefcase", review: false },
  { value: "GOVERNMENT", label: "Gobierno / Sector público", icon: "landmark", review: true },
  { value: "POLITICAL", label: "Campaña electoral / partido", icon: "vote", review: true },
  { value: "OTHER", label: "Otro", icon: "help", review: false },
] as const;

export const ADVERTISER_TYPE_VALUES = ADVERTISER_TYPES.map((t) => t.value) as [
  Vertical,
  ...Vertical[],
];

/** Tipos que siempre revisa un humano antes de dar acceso. */
export const REVIEW_VERTICALS: readonly Vertical[] = ["GOVERNMENT", "POLITICAL"];

export function requiresManualReview(vertical: Vertical | null | undefined): boolean {
  return Boolean(vertical && REVIEW_VERTICALS.includes(vertical));
}

export const NICHES = [
  "Humor",
  "Gaming",
  "Música",
  "Deportes",
  "Noticias",
  "Educación",
  "Lifestyle",
  "Belleza",
  "Comida",
  "Tecnología",
  "Finanzas",
  "Podcast",
  "Fitness",
  "Anime",
  "Reacciones",
  "Clips de stream",
  "Farándula",
  "True crime",
  "Fútbol",
  "Esports",
  "Música urbana",
  "Baile",
  "K-pop",
  "Moda y outfits",
  "Viajes",
  "Mascotas",
  "Familia y crianza",
  "Hogar y deco",
  "Emprendimiento",
  "Cripto",
  "Motor",
  "Salud mental",
  "Religión",
] as const;
export const MAX_NICHES = 5;

export const SECTORS = [
  "Alimentos y bebidas",
  "Restaurantes y cafeterías",
  "Moda y accesorios",
  "Belleza y cuidado personal",
  "Tecnología y apps",
  "Telecomunicaciones",
  "Educación",
  "Salud y bienestar",
  "Banca, finanzas y seguros",
  "Inmobiliaria y construcción",
  "Turismo y hoteles",
  "Entretenimiento y eventos",
  "Música",
  "Medios, podcast y streaming",
  "Deportes",
  "Automotriz",
  "Comercio y retail",
  "Servicios profesionales",
  "ONG y causas sociales",
  "Sector público",
  "Política",
  "Otro",
] as const;

/** Países (código ISO → nombre). El Salvador primero: es el mercado inicial. */
export const COUNTRIES: ReadonlyArray<readonly [string, string]> = [
  ["SV", "El Salvador"],
  ["GT", "Guatemala"],
  ["HN", "Honduras"],
  ["NI", "Nicaragua"],
  ["CR", "Costa Rica"],
  ["PA", "Panamá"],
  ["MX", "México"],
  ["US", "Estados Unidos"],
  ["CO", "Colombia"],
  ["VE", "Venezuela"],
  ["EC", "Ecuador"],
  ["PE", "Perú"],
  ["BO", "Bolivia"],
  ["CL", "Chile"],
  ["AR", "Argentina"],
  ["UY", "Uruguay"],
  ["PY", "Paraguay"],
  ["DO", "República Dominicana"],
  ["PR", "Puerto Rico"],
  ["CU", "Cuba"],
  ["ES", "España"],
  ["CA", "Canadá"],
  ["BR", "Brasil"],
  ["OT", "Otro"],
];
export const COUNTRY_CODES = COUNTRIES.map(([c]) => c) as [string, ...string[]];
export const countryName = (code: string | null | undefined) =>
  COUNTRIES.find(([c]) => c === code)?.[1] ?? code ?? "—";

export const SOCIAL_NETWORKS = [
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
  { key: "x", label: "X" },
  { key: "twitch", label: "Twitch" },
  { key: "kick", label: "Kick" },
] as const;
export type SocialKey = (typeof SOCIAL_NETWORKS)[number]["key"];

export const MIN_AGE = 18;
