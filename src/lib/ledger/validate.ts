import { accountKey } from "./accounts";
import { LedgerValidationError } from "./errors";
import type { PostTransactionInput } from "./types";

export const MAX_ENTRY_CENTS = 2_000_000_000; // cabe en Int de Postgres (2^31 - 1)

/**
 * Valida y normaliza las entradas (función pura, sin I/O):
 * - montos enteros, distintos de cero y dentro de rango
 * - al menos 2 cuentas distintas
 * - suman exactamente 0
 * Si una misma cuenta aparece varias veces, se agrupa en una sola entrada.
 * Devuelve las entradas agrupadas, ordenadas por clave de cuenta.
 */
export function normalizePostings(
  input: Pick<PostTransactionInput, "postings" | "idempotencyKey">,
): {
  key: string;
  ref: PostTransactionInput["postings"][number]["account"];
  amountCents: number;
}[] {
  if (!input.idempotencyKey || input.idempotencyKey.trim().length === 0) {
    throw new LedgerValidationError("Falta la clave de idempotencia");
  }
  if (input.idempotencyKey.length > 200) {
    throw new LedgerValidationError("La clave de idempotencia es demasiado larga");
  }
  if (!Array.isArray(input.postings) || input.postings.length < 2) {
    throw new LedgerValidationError("Una transacción necesita al menos 2 entradas");
  }

  const grouped = new Map<
    string,
    { ref: (typeof input.postings)[number]["account"]; amountCents: number }
  >();
  let sum = 0;
  for (const p of input.postings) {
    const amt = p.amountCents;
    if (!Number.isSafeInteger(amt)) {
      throw new LedgerValidationError(`Monto inválido (${amt}): debe ser un entero en centavos`);
    }
    if (amt === 0) throw new LedgerValidationError("Las entradas no pueden ser de monto 0");
    if (Math.abs(amt) > MAX_ENTRY_CENTS) {
      throw new LedgerValidationError(`Monto fuera de rango: ${amt}`);
    }
    const key = accountKey(p.account);
    const prev = grouped.get(key);
    grouped.set(key, { ref: p.account, amountCents: (prev?.amountCents ?? 0) + amt });
    sum += amt;
  }

  if (sum !== 0) {
    throw new LedgerValidationError(`Las entradas no cuadran: suman ${sum} en lugar de 0`);
  }

  const entries = [...grouped.entries()]
    .map(([key, v]) => ({ key, ref: v.ref, amountCents: v.amountCents }))
    .filter((e) => e.amountCents !== 0)
    .sort((a, b) => a.key.localeCompare(b.key));

  if (entries.length < 2) {
    throw new LedgerValidationError("La transacción debe mover dinero entre al menos 2 cuentas");
  }
  return entries;
}
