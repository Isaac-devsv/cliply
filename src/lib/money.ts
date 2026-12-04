/**
 * Utilidades de dinero. Todo monto se maneja en centavos enteros (USD).
 * Nunca usar float para montos guardados o movidos en el ledger.
 */

const usd = new Intl.NumberFormat("es-SV", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdCompact = new Intl.NumberFormat("es-SV", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`Monto inválido: se esperaban centavos enteros y llegó ${cents}`);
  }
}

/** 1999 → "US$19.99" (formato es-SV). */
export function formatUSD(cents: number): string {
  assertCents(cents);
  return usd.format(cents / 100);
}

/** 150000 → "US$1,500" (sin decimales, para cifras grandes de marketing). */
export function formatUSDCompact(cents: number): string {
  assertCents(cents);
  return usdCompact.format(Math.round(cents / 100));
}

/**
 * Convierte texto de dólares ("19.99", "20", "1,250.5") a centavos enteros
 * sin pasar por aritmética de float. Devuelve null si no es válido.
 */
export function parseUSDToCents(input: string): number | null {
  const clean = input
    .trim()
    .replace(/^US\$|^\$/, "")
    .replace(/,/g, "");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(clean);
  if (!m) return null;
  const dollars = Number(m[1]);
  const cents = Number((m[2] ?? "").padEnd(2, "0"));
  const total = dollars * 100 + cents;
  return Number.isSafeInteger(total) ? total : null;
}

/** Aplica puntos básicos (1 bps = 0.01 %) redondeando hacia abajo a centavos. */
export function applyBps(cents: number, bps: number): number {
  assertCents(cents);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) {
    throw new RangeError(`bps fuera de rango: ${bps}`);
  }
  return Math.floor((cents * bps) / 10_000);
}

const views = new Intl.NumberFormat("es-SV");
const viewsCompact = new Intl.NumberFormat("es-SV", { notation: "compact" });

export function formatNumber(n: number): string {
  return views.format(n);
}

export function formatCompactNumber(n: number): string {
  return viewsCompact.format(n);
}
