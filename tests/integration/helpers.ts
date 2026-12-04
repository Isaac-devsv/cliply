import { db } from "@/lib/db";

/** Vacía las tablas del ledger. TRUNCATE no dispara los triggers de solo inserción. */
export async function resetLedger() {
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "LedgerEntry", "LedgerTransaction", "LedgerAccount" RESTART IDENTITY CASCADE',
  );
}

let seq = 0;
/** Id único y legible para entidades ficticias en los tests. */
export function uid(prefix: string) {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq}`;
}
