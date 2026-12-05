/**
 * Validación de archivos subidos (comprobantes). No confiamos en la extensión ni en el
 * MIME que manda el navegador: verificamos la firma real del archivo (magic bytes).
 */

export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_PROOF_TYPES = {
  "application/pdf": { ext: "pdf", magic: [[0x25, 0x50, 0x44, 0x46]] }, // %PDF
  "image/png": { ext: "png", magic: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]] },
  "image/jpeg": { ext: "jpg", magic: [[0xff, 0xd8, 0xff]] },
  "image/webp": { ext: "webp", magic: [[0x52, 0x49, 0x46, 0x46]] }, // RIFF....WEBP
} as const;

export type ProofMime = keyof typeof ALLOWED_PROOF_TYPES;

function startsWith(bytes: Uint8Array, sig: readonly number[], offset = 0) {
  return sig.every((b, i) => bytes[offset + i] === b);
}

/** Detecta el tipo real por la firma del archivo. */
export function sniffProofType(bytes: Uint8Array): ProofMime | null {
  for (const [mime, def] of Object.entries(ALLOWED_PROOF_TYPES) as [
    ProofMime,
    (typeof ALLOWED_PROOF_TYPES)[ProofMime],
  ][]) {
    if (def.magic.some((sig) => startsWith(bytes, sig))) {
      if (mime === "image/webp" && !startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) continue;
      return mime;
    }
  }
  return null;
}

export type UploadCheck = { ok: true; mime: ProofMime; ext: string } | { ok: false; error: string };

export function validateProof(bytes: Uint8Array): UploadCheck {
  if (bytes.byteLength === 0)
    return { ok: false, error: "Adjunta el comprobante de la transferencia" };
  if (bytes.byteLength > MAX_PROOF_BYTES) {
    return { ok: false, error: "El archivo pesa más de 5 MB" };
  }
  const mime = sniffProofType(bytes);
  if (!mime) return { ok: false, error: "Sube un PDF o una imagen (PNG, JPG o WebP)" };
  return { ok: true, mime, ext: ALLOWED_PROOF_TYPES[mime].ext };
}

/** Las claves internas siempre tienen esta forma: evita path traversal al leer. */
export const STORAGE_KEY_RE = /^proofs\/[a-f0-9-]{36}\.(pdf|png|jpg|webp)$/;

export function mimeForKey(key: string): ProofMime | null {
  const ext = key.split(".").pop();
  const found = (Object.entries(ALLOWED_PROOF_TYPES) as [ProofMime, { ext: string }][]).find(
    ([, d]) => d.ext === ext,
  );
  return found ? found[0] : null;
}

/** Documentos de identidad: solo imágenes; se guardan cifradas. */
export const IDENTITY_KEY_RE = /^identity\/[a-f0-9-]{36}\.(png|jpg|webp)$/;

export function validateIdentityImage(bytes: Uint8Array, label: string): UploadCheck {
  if (bytes.byteLength === 0) return { ok: false, error: `Sube la foto de ${label}` };
  if (bytes.byteLength > MAX_PROOF_BYTES)
    return { ok: false, error: "Cada foto debe pesar menos de 5 MB" };
  const mime = sniffProofType(bytes);
  if (!mime || mime === "application/pdf") {
    return { ok: false, error: `La foto de ${label} debe ser PNG, JPG o WebP` };
  }
  return { ok: true, mime, ext: ALLOWED_PROOF_TYPES[mime].ext };
}

/* ── Imágenes públicas dentro de la app: avatares y capturas de soporte ── */

export type ImageMime = "image/png" | "image/jpeg" | "image/webp" | "image/gif";
const IMAGE_EXT: Record<ImageMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type ImageCheck = { ok: true; mime: ImageMime; ext: string } | { ok: false; error: string };

/** Valida una imagen por su firma real. GIF solo si se permite. */
export function validateImage(
  bytes: Uint8Array,
  opts: { label: string; allowGif?: boolean; maxBytes?: number },
): ImageCheck {
  const max = opts.maxBytes ?? MAX_PROOF_BYTES;
  if (bytes.byteLength === 0) return { ok: false, error: `Sube ${opts.label}` };
  if (bytes.byteLength > max) {
    return { ok: false, error: `La imagen debe pesar menos de ${Math.round(max / 1024 / 1024)} MB` };
  }
  let mime: ImageMime | null = null;
  if (opts.allowGif && startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) mime = "image/gif";
  else {
    const p = sniffProofType(bytes);
    if (p && p !== "application/pdf") mime = p;
  }
  if (!mime) {
    return {
      ok: false,
      error: opts.allowGif ? "Sube una imagen JPG, PNG, WebP o GIF" : "Sube una imagen JPG, PNG o WebP",
    };
  }
  return { ok: true, mime, ext: IMAGE_EXT[mime] };
}

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const AVATAR_KEY_RE = /^avatars\/[a-f0-9-]{36}\.(png|jpg|webp)$/;
export const SUPPORT_KEY_RE = /^support\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/;

export function imageMimeForKey(key: string): ImageMime | null {
  const ext = key.split(".").pop();
  const found = (Object.entries(IMAGE_EXT) as [ImageMime, string][]).find(([, e]) => e === ext);
  return found ? found[0] : null;
}

/** Fuente de la foto de perfil: clave interna o URL https (p. ej. Google). */
export function avatarSrc(image: string | null | undefined): string | null {
  if (!image) return null;
  if (AVATAR_KEY_RE.test(image)) return `/api/archivos/${image}`;
  if (image.startsWith("https://")) return image;
  return null;
}
