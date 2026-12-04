/**
 * Extrae el id de un video de TikTok de su URL pública.
 * Acepta: https://www.tiktok.com/@usuario/video/7300000000000000000 (con o sin query).
 * Los enlaces cortos (vm.tiktok.com) requieren seguir una redirección: se piden completos.
 */
const VIDEO_URL_RE =
  /^https:\/\/(?:www\.|m\.)?tiktok\.com\/@([\w.]{1,64})\/video\/(\d{8,25})(?:[/?#].*)?$/i;

export type ParsedVideoUrl = { username: string; videoId: string };

export function parseTikTokVideoUrl(input: string): ParsedVideoUrl | null {
  const m = VIDEO_URL_RE.exec(input.trim());
  if (!m) return null;
  return { username: m[1]!.toLowerCase(), videoId: m[2]! };
}

export function isShortTikTokUrl(input: string): boolean {
  return /^https?:\/\/(vm|vt)\.tiktok\.com\//i.test(input.trim());
}

export function canonicalVideoUrl(username: string, videoId: string): string {
  return `https://www.tiktok.com/@${username}/video/${videoId}`;
}

/** Los ids de TikTok codifican la fecha de publicación en sus 32 bits altos (Unix en segundos). */
export function videoIdTimestamp(videoId: string): number | null {
  try {
    const secs = Number(BigInt(videoId) >> 32n);
    // Plausible: entre 2016 y mañana.
    return secs > 1_451_606_400 && secs < Date.now() / 1000 + 86_400 ? secs : null;
  } catch {
    return null;
  }
}

/** Genera un id con la fecha dada (para el modo mock y los tests). */
export function makeVideoId(unixSeconds: number, salt: number): string {
  return ((BigInt(Math.floor(unixSeconds)) << 32n) | BigInt(salt >>> 0)).toString();
}

/**
 * Enlace a un video apto para un `href`: solo https y dominios de TikTok. Defensa en
 * profundidad contra `javascript:` u otros esquemas si un dato llegara alterado.
 */
export function safeVideoHref(url: string): string | undefined {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return undefined;
    const host = u.hostname.toLowerCase();
    return host === "tiktok.com" || host.endsWith(".tiktok.com") ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}
