import { AppointmentDetail } from '../appointment-drawer/appointment-detail';

/** Día visible de la semana, de lunes a sábado. */
export interface CalendarDay {
  readonly dow: string;
  readonly dom: number;
  readonly long: string;
  readonly today?: boolean;
}

/** Cita ubicada en la cuadrícula. `start` y `duration` están en horas decimales (10.5 = 10:30). */
export interface CalendarEvent {
  readonly day: number;
  readonly start: number;
  readonly duration: number;
  readonly detail: AppointmentDetail;
}

/** Bloque de disponibilidad del médico; `closed` lo marca como cerrado. */
export interface CalendarAvailability {
  readonly day: number;
  readonly start: number;
  readonly duration: number;
  readonly closed?: boolean;
  readonly label?: string;
}

export type CalendarMode = 'day' | 'week';

/** Primera hora que dibuja la cuadrícula; los eventos se ubican restando este valor. */
export const CALENDAR_FIRST_HOUR = 7;
export const CALENDAR_HOURS = 12;

/** Formatea una hora decimal como "9:30". */
export function formatHour(hour: number): string {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  return `${whole}:${String(minutes).padStart(2, '0')}`;
}
