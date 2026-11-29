import { AppointmentDetail } from '../appointment-drawer/appointment-detail';
import { CalendarDay, CalendarEvent, formatHour } from '../calendar-panel/calendar.models';

/** Semana de ejemplo del prototipo (lunes 30 de noviembre de 2026 a sábado 5 de diciembre). */
export const WEEK_DAYS: readonly CalendarDay[] = [
  { dow: 'lun', dom: 30, long: 'Lunes 30 de noviembre', today: true },
  { dow: 'mar', dom: 1, long: 'Martes 1 de diciembre' },
  { dow: 'mié', dom: 2, long: 'Miércoles 2 de diciembre' },
  { dow: 'jue', dom: 3, long: 'Jueves 3 de diciembre' },
  { dow: 'vie', dom: 4, long: 'Viernes 4 de diciembre' },
  { dow: 'sáb', dom: 5, long: 'Sábado 5 de diciembre' },
];

export const WEEK_LABEL = '30 nov al 5 dic, 2026';
export const DAY_LABEL = 'Lunes 30 de noviembre, 2026';
export const TODAY_LONG = 'Lunes 30 de noviembre de 2026';
/** 11:20 en hora decimal. */
export const NOW_HOUR = 11.33;
export const NOW_LABEL = 'Ahora, 11:20';

type EventDetail = Omit<AppointmentDetail, 'date' | 'time' | 'cancelReason' | 'live'> &
  Partial<Pick<AppointmentDetail, 'cancelReason' | 'live'>>;

/** Arma una cita de ejemplo ubicada en la cuadrícula, con la fecha y hora ya formateadas. */
export function weekEvent(day: number, start: number, duration: number, detail: EventDetail): CalendarEvent {
  return {
    day,
    start,
    duration,
    detail: {
      cancelReason: null,
      live: false,
      ...detail,
      date: WEEK_DAYS[day].long,
      time: `${formatHour(start)} a ${formatHour(start + duration)}`,
    },
  };
}
