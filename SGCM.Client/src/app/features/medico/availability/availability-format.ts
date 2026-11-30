import { dayInstant, formatShortDate } from '../../../core/time/business-time';
import { AvailabilitySeries } from './availability.models';

/** Días de la semana en ISO 8601 (1 = lunes ... 7 = domingo) con su nombre en español. */
export const WEEKDAYS: readonly { readonly iso: number; readonly name: string }[] = [
  { iso: 1, name: 'lunes' },
  { iso: 2, name: 'martes' },
  { iso: 3, name: 'miércoles' },
  { iso: 4, name: 'jueves' },
  { iso: 5, name: 'viernes' },
  { iso: 6, name: 'sábado' },
  { iso: 7, name: 'domingo' },
];

/** Nombre de un día ISO con la inicial en mayúscula, por ejemplo `Lunes`. */
export function capitalizedWeekday(iso: number): string {
  const name = WEEKDAYS.find((day) => day.iso === iso)?.name ?? '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Días de una serie en lenguaje corriente, por ejemplo `Lunes, martes y jueves`. */
export function formatDays(days: readonly number[]): string {
  const names = WEEKDAYS.filter((day) => days.includes(day.iso)).map((day) => day.name);
  const text = names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Vigencia de una serie: `1 nov 2026 a 28 feb 2027` o `Desde 1 nov 2026, sin fin`. */
export function formatValidity(series: Pick<AvailabilitySeries, 'startDate' | 'endDate'>): string {
  const start = formatShortDate(dayInstant(series.startDate));
  return series.endDate === null ? `Desde ${start}, sin fin` : `${start} a ${formatShortDate(dayInstant(series.endDate))}`;
}

/** `1 cita` o `3 citas`. */
export function appointmentsCount(count: number): string {
  return count === 1 ? '1 cita' : `${count} citas`;
}
