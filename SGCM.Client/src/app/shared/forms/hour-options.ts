/** Hora en punto elegible: `value` es el número de hora (0 a 23) y `label` su texto, por ejemplo `8:00`. */
export interface HourOption {
  readonly value: number;
  readonly label: string;
}

const HOURS_PER_DAY = 24;

/**
 * Horas en punto de un día. Los horarios de disponibilidad se eligen de esta lista y no se escriben, así que ninguna
 * hora que no sea en punto llega a la API.
 */
export const HOUR_OPTIONS: readonly HourOption[] = Array.from({ length: HOURS_PER_DAY }, (_, hour) => ({
  value: hour,
  label: `${hour}:00`,
}));

/** Hora en punto en el formato que espera la API (`HH:mm:ss`), por ejemplo `08:00:00`. */
export function hourToApiTime(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00:00`;
}

/** Hora en punto como `HH:mm`, para armar un instante con `businessLocalToIso`. */
export function hourToClock(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/** Hora (0 a 23) de un valor `HH:mm` o `HH:mm:ss` de la API, o `null` si no es una hora válida. */
export function apiTimeToHour(time: string): number | null {
  const match = /^(\d{2}):\d{2}(?::\d{2})?$/.exec(time);
  const hour = match === null ? NaN : Number(match[1]);
  return hour >= 0 && hour < HOURS_PER_DAY ? hour : null;
}
