import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { STORAGE_KEY_RE, validateProof } from "@/lib/uploads";
import { DomainError } from "@/lib/errors";

/**
 * Almacenamiento privado en disco local (MVP). Los archivos NO están en /public:
 * solo se sirven por /api/archivos, que verifica permisos. En producción se cambia
 * por un bucket privado (S3/R2) manteniendo esta misma interfaz.
 */

function root() {
  return path.resolve(process.cwd(), env.UPLOAD_DIR);
}

export async function saveProof(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateProof(bytes);
  if (!check.ok) throw new DomainError("INVALID_FILE", check.error);
  const key = `proofs/${randomUUID()}.${check.ext}`;
  const full = path.join(root(), key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
  return key;
}

export async function readStored(key: string): Promise<Buffer> {
  if (!STORAGE_KEY_RE.test(key)) throw new DomainError("INVALID_KEY", "Archivo inválido");
  return readFile(path.join(root(), key));
}
