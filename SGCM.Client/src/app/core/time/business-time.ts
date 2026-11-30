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

/** Un día `yyyy-MM-dd` como instante al mediodía UTC, que cae el mismo día en la zona del negocio. */
export function dayInstant(dateKey: string): string {
  return `${dateKey}T12:00:00Z`;
}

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

const hourFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE, hourCycle: 'h23', hour: '2-digit',
});

/** Hora del día (0 a 23) del negocio en la que cae un instante, para preseleccionar horas en punto. */
export function businessHourOf(instant: Date | string): number {
  return Number(hourFormat.format(new Date(instant)));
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

const offsetFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const MINUTE_MS = 60_000;

/** Desfase en minutos de la zona del negocio respecto a UTC en un instante (negativo al oeste). */
function businessOffsetMinutes(instant: Date): number {
  const parts = Object.fromEntries(offsetFormat.formatToParts(instant).map((part) => [part.type, Number(part.value)]));
  const asUtc = Date.UTC(parts['year'], parts['month'] - 1, parts['day'], parts['hour'], parts['minute'], parts['second']);
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / MINUTE_MS);
}

/**
 * Instante (ISO, en UTC) que corresponde a una fecha y una hora escritas en la zona del negocio, por ejemplo el valor
 * de un `<input type="datetime-local">`; así no depende de la zona del navegador.
 *
 * @param dateKey Fecha `yyyy-MM-dd`.
 * @param time Hora `HH:mm`.
 * @returns El instante en ISO 8601, o `null` si la fecha o la hora no son válidas.
 */
export function businessLocalToIso(dateKey: string, time: string): string | null {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const clock = /^(\d{2}):(\d{2})$/.exec(time);
  if (date === null || clock === null) {
    return null;
  }
  const wall = Date.UTC(Number(date[1]), Number(date[2]) - 1, Number(date[3]), Number(clock[1]), Number(clock[2]));
  if (Number.isNaN(wall)) {
    return null;
  }
  // Se resta el desfase de la zona en ese momento; se corrige una vez por si el desfase cambia cerca del instante.
  const first = wall - businessOffsetMinutes(new Date(wall)) * MINUTE_MS;
  const instant = wall - businessOffsetMinutes(new Date(first)) * MINUTE_MS;
  return new Date(instant).toISOString();
}
