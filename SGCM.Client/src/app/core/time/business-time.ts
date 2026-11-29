/** Zona horaria del negocio: toda fecha y hora se muestra en ella aunque el navegador esté en otra. */
export const BUSINESS_TIME_ZONE = 'America/Santo_Domingo';

const LOCALE = 'es-DO';
const DAY_MS = 86_400_000;

const dateKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const longDateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: BUSINESS_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});
const shortDateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: BUSINESS_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: BUSINESS_TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: false,
});
const NOON_UTC_HOURS = 12;

/** Fecha del negocio (`yyyy-MM-dd`) en la que cae un instante. */
export function businessDate(instant: Date | string): string {
  return dateKeyFormat.format(new Date(instant));
}

/** Hoy en la zona del negocio (`yyyy-MM-dd`), que de noche difiere de la fecha en UTC. */
export function todayInBusinessZone(now: Date = new Date()): string {
  return businessDate(now);
}

/** Ejemplo: `jueves, 3 de diciembre de 2026`. */
export function formatLongDate(instant: Date | string): string {
  return longDateFormat.format(new Date(instant));
}

/** Ejemplo: `3 dic 2026`. */
export function formatShortDate(instant: Date | string): string {
  return shortDateFormat.format(new Date(instant)).replace(/\./g, '');
}

/** Hora del negocio de 24 horas, por ejemplo `9:00` o `14:00`. */
export function formatTime(instant: Date | string): string {
  return timeFormat.format(new Date(instant));
}

/** Ejemplo: `9:00 a 11:00`. */
export function formatTimeRange(start: Date | string, end: Date | string): string {
  return `${formatTime(start)} a ${formatTime(end)}`;
}

/** Suma días a una fecha `yyyy-MM-dd` sin pasar por la zona horaria del navegador. */
export function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, NOON_UTC_HOURS) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Día de la semana de una fecha `yyyy-MM-dd`, con el lunes en 0 y el domingo en 6. */
export function weekdayIndex(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  return (new Date(Date.UTC(year, month - 1, day, NOON_UTC_HOURS)).getUTCDay() + 6) % 7;
}

/** Lunes de la semana de una fecha `yyyy-MM-dd`. */
export function mondayOf(dateKey: string): string {
  return addDays(dateKey, -weekdayIndex(dateKey));
}

const dayLabelFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short', day: 'numeric' });
const monthFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short' });
const rangeFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'short' });
const yearFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', year: 'numeric' });

function utcNoon(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, NOON_UTC_HOURS));
}

/** Ejemplo: `Vie 4`. */
export function dayLabel(dateKey: string): string {
  const text = dayLabelFormat.format(utcNoon(dateKey)).replace(/\./g, '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Ejemplo: `dic`. */
export function monthLabel(dateKey: string): string {
  return monthFormat.format(utcNoon(dateKey)).replace(/\./g, '');
}

/** Ejemplo: `30 nov al 5 dic, 2026`. */
export function weekRangeLabel(mondayKey: string, lastKey: string): string {
  const year = yearFormat.format(utcNoon(lastKey));
  return `${rangeFormat.format(utcNoon(mondayKey)).replace(/\./g, '')} al ${rangeFormat.format(utcNoon(lastKey)).replace(/\./g, '')}, ${year}`;
}
