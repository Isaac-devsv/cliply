import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decrypt, encrypt } from "@/lib/crypto";
import {
  AVATAR_KEY_RE,
  IDENTITY_KEY_RE,
  MAX_AVATAR_BYTES,
  STORAGE_KEY_RE,
  SUPPORT_KEY_RE,
  validateIdentityImage,
  validateImage,
  validateProof,
} from "@/lib/uploads";
import { DomainError } from "@/lib/errors";

/**
 * Almacenamiento privado. Los archivos NO están en /public: solo se sirven por
 * /api/archivos, que verifica permisos.
 *  - STORAGE_DRIVER=fs  disco local (UPLOAD_DIR). Para desarrollo o un servidor con disco.
 *  - STORAGE_DRIVER=db  tabla StoredFile en Postgres. Para hosting serverless (Vercel),
 *    donde el disco se borra en cada despliegue. Los comprobantes pesan ≤ 5 MB.
 */

function root() {
  return path.resolve(process.cwd(), env.UPLOAD_DIR);
}

async function writeStored(key: string, bytes: Uint8Array) {
  if (env.STORAGE_DRIVER === "db") {
    await db.storedFile.create({ data: { key, data: Buffer.from(bytes), size: bytes.byteLength } });
    return;
  }
  const full = path.join(root(), key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
}

/**
 * Foto de un documento de identidad. Se valida por su firma y se guarda CIFRADA
 * (AES-256-GCM), así ni el disco ni un respaldo de la base la exponen.
 */
export async function saveIdentityFile(file: File, label: string): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateIdentityImage(bytes, label);
  if (!check.ok) throw new DomainError("INVALID_FILE", check.error);
  const key = `identity/${randomUUID()}.${check.ext}`;
  const sealed = encrypt(Buffer.from(bytes).toString("base64"));
  await writeStored(key, new TextEncoder().encode(sealed));
  return key;
}

export async function readIdentityFile(key: string): Promise<Buffer> {
  if (!IDENTITY_KEY_RE.test(key)) throw new DomainError("INVALID_KEY", "Archivo inválido");
  const raw = await readRaw(key);
  return Buffer.from(decrypt(raw.toString("utf8")), "base64");
}

/** Foto de perfil (visible para usuarios con sesión). */
export async function saveAvatar(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateImage(bytes, { label: "una foto", maxBytes: MAX_AVATAR_BYTES });
  if (!check.ok) throw new DomainError("INVALID_FILE", check.error);
  const key = `avatars/${randomUUID()}.${check.ext}`;
  await writeStored(key, bytes);
  return key;
}

/** Captura adjunta a un ticket de soporte (la ven su autor y los admins). */
export async function saveSupportFile(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateImage(bytes, { label: "una captura", allowGif: true });
  if (!check.ok) throw new DomainError("INVALID_FILE", check.error);
  const key = `support/${randomUUID()}.${check.ext}`;
  await writeStored(key, bytes);
  return key;
}

/** Lee avatares o capturas de soporte (sin cifrar). */
export async function readImageFile(key: string): Promise<Buffer> {
  if (!AVATAR_KEY_RE.test(key) && !SUPPORT_KEY_RE.test(key)) {
    throw new DomainError("INVALID_KEY", "Archivo inválido");
  }
  return readRaw(key);
}

export async function saveProof(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateProof(bytes);
  if (!check.ok) throw new DomainError("INVALID_FILE", check.error);
  const key = `proofs/${randomUUID()}.${check.ext}`;
  if (env.STORAGE_DRIVER === "db") {
    await db.storedFile.create({ data: { key, data: Buffer.from(bytes), size: bytes.byteLength } });
    return key;
  }
  const full = path.join(root(), key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
  return key;
}

export async function readStored(key: string): Promise<Buffer> {
  if (!STORAGE_KEY_RE.test(key)) throw new DomainError("INVALID_KEY", "Archivo inválido");
  return readRaw(key);
}

async function readRaw(key: string): Promise<Buffer> {
  if (env.STORAGE_DRIVER === "db") {
    const row = await db.storedFile.findUnique({ where: { key } });
    if (row) return Buffer.from(row.data);
    // Si se cambió de driver, los archivos viejos siguen en disco.
  }
  return readFile(path.join(root(), key));
}

/** Borra un avatar (mejor esfuerzo: si ya no existe, no pasa nada). */
export async function deleteAvatarFile(key: string): Promise<void> {
  if (!AVATAR_KEY_RE.test(key)) return;
  try {
    if (env.STORAGE_DRIVER === "db") await db.storedFile.deleteMany({ where: { key } });
    await rm(path.join(root(), key), { force: true });
  } catch {
    // Ignorado: un archivo huérfano no afecta a nadie.
  }
}
