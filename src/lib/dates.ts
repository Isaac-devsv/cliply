export const APP_TIMEZONE = "America/El_Salvador";
export const APP_LOCALE = "es-SV";

const dateFmt = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(d: Date | string): string {
  return dateFmt.format(new Date(d));
}

export function formatDateTime(d: Date | string): string {
  return dateTimeFmt.format(new Date(d));
}

/** Trunca una fecha a la hora en punto (UTC). Usado para deduplicar snapshots. */
export function truncateToHour(d: Date): Date {
  const t = new Date(d);
  t.setUTCMinutes(0, 0, 0);
  return t;
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

// ─── Fechas locales (El Salvador) ─────────────────────────────────
// El Salvador usa UTC-6 todo el año (sin horario de verano), así que un offset fijo es exacto.
const SV_OFFSET = "-06:00";
const DATE_INPUT_RE = /^\d{4}-\d{2}-\d{2}$/;

const isoDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * "2026-12-04" → instante de inicio (00:00) o fin (23:59:59.999) de ese día en El Salvador.
 * Devuelve null si el texto no es una fecha válida.
 */
export function parseLocalDate(input: string, endOfDay = false): Date | null {
  if (!DATE_INPUT_RE.test(input)) return null;
  const time = endOfDay ? "23:59:59.999" : "00:00:00.000";
  const d = new Date(`${input}T${time}${SV_OFFSET}`);
  if (Number.isNaN(d.getTime())) return null;
  // Rechaza fechas que se "desbordan" (p. ej. 2026-02-31).
  return toLocalDateInput(d) === input ? d : null;
}

/** Instante → "YYYY-MM-DD" del día correspondiente en El Salvador (para <input type="date">). */
export function toLocalDateInput(d: Date): string {
  return isoDateFmt.format(d);
}

export function todayLocalInput(now: Date = new Date()): string {
  return toLocalDateInput(now);
}

/** Días calendario entre dos fechas "YYYY-MM-DD" (b − a). */
export function daysBetweenLocalDates(a: string, b: string): number {
  const da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((db - da) / 86_400_000);
}
