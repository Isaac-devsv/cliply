import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { STORAGE_KEY_RE, validateProof } from "@/lib/uploads";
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
  if (env.STORAGE_DRIVER === "db") {
    const row = await db.storedFile.findUnique({ where: { key } });
    if (row) return Buffer.from(row.data);
    // Si se cambió de driver, los archivos viejos siguen en disco.
  }
  return readFile(path.join(root(), key));
}
