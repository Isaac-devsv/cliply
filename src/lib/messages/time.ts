import { APP_LOCALE, APP_TIMEZONE } from "@/lib/dates";

const timeFmt = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: APP_TIMEZONE,
  hour: "numeric",
  minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: APP_TIMEZONE,
  day: "numeric",
  month: "short",
});
const keyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "YYYY-MM-DD" del día en El Salvador (para agrupar mensajes por día). */
export function chatDayKey(d: Date | string): string {
  return keyFmt.format(new Date(d));
}

/** Hora si es de hoy; si no, día y mes (hora de El Salvador). */
export function formatChatTime(d: Date | string, now: Date = new Date()): string {
  const date = new Date(d);
  return chatDayKey(date) === chatDayKey(now) ? timeFmt.format(date) : dayFmt.format(date);
}

export function formatMessageTime(d: Date | string): string {
  return timeFmt.format(new Date(d));
}

/** Encabezado de día dentro de la conversación: "Hoy", "Ayer" o la fecha. */
export function formatChatDay(d: Date | string, now: Date = new Date()): string {
  const key = chatDayKey(d);
  if (key === chatDayKey(now)) return "Hoy";
  if (key === chatDayKey(new Date(now.getTime() - 86_400_000))) return "Ayer";
  return dayFmt.format(new Date(d));
}
