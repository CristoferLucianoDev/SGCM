import { AppointmentStatus } from '../status/appointment-status';

/** Día visible del calendario. `key` es la fecha del negocio (`yyyy-MM-dd`). */
export interface CalendarDay {
  readonly key: string;
  readonly dow: string;
  readonly dom: number;
  readonly long: string;
  readonly today: boolean;
}

/** Cita ubicada en la cuadrícula. `start` y `duration` están en horas decimales (10.5 = 10:30). */
export interface CalendarEvent {
  readonly id: number;
  /** Posición del día dentro de `days`. */
  readonly day: number;
  readonly start: number;
  readonly duration: number;
  readonly title: string;
  readonly specialty: string;
  readonly status: AppointmentStatus;
  /** La consulta está en curso ahora mismo. */
  readonly live: boolean;
}

export type CalendarMode = 'day' | 'week';

/** Rango de horas que dibuja la cuadrícula por defecto (de 7:00 a 19:00). */
export const CALENDAR_DEFAULT_FIRST_HOUR = 7;
export const CALENDAR_DEFAULT_HOURS = 12;

/** Formatea una hora decimal como "9:30". */
export function formatHour(hour: number): string {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  return `${whole}:${String(minutes).padStart(2, '0')}`;
}
