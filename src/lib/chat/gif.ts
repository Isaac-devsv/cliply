/**
 * GIFs de GIPHY en los chats. Solo guardamos URLs de su CDN con forma conocida (sin
 * parámetros), así nadie puede incrustar imágenes de cualquier dominio.
 */
const GIF_URL_RE =
  /^https:\/\/(media[0-9]?|i)\.giphy\.com\/media\/[A-Za-z0-9._-]{1,200}\/[A-Za-z0-9._-]{1,80}\.(gif|webp)$/;

export function normalizeGifUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 500) return null;
  const clean = raw.split("?")[0]!;
  return GIF_URL_RE.test(clean) ? clean : null;
}
