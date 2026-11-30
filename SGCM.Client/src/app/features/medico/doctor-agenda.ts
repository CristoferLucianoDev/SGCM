import { addDays, businessDate, dayLabel, formatLongDate, formatTime } from '../../core/time/business-time';
import { CalendarDay, CalendarEvent } from '../../shared/calendar-panel/calendar.models';
import { toUiStatus } from '../paciente/appointment-status';
import { DoctorAppointment } from './medico.models';

const DAYS_PER_WEEK = 7;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DEFAULT_FIRST_HOUR = 7;
const DEFAULT_LAST_HOUR = 19;

/** Hora del día como número decimal: `09:30` o `9:30:00` es 9.5. */
export function toDecimalHour(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours + (minutes ?? 0) / MINUTES_PER_HOUR;
}

/** La consulta está en curso: confirmada y con la hora actual entre su inicio y su fin. */
export function isLiveNow(item: Pick<DoctorAppointment, 'status' | 'startsAt' | 'endsAt'>, nowMs: number): boolean {
  return item.status === 'confirmed' && Date.parse(item.startsAt) <= nowMs && nowMs < Date.parse(item.endsAt);
}

/** Los siete días de la semana que empieza en `mondayKey`, con el de hoy marcado. */
export function buildWeek(mondayKey: string, today: string): readonly CalendarDay[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, offset) => {
    const key = addDays(mondayKey, offset);
    const [dow, dom] = dayLabel(key).toLowerCase().split(' ');
    return { key, dow, dom: Number(dom), long: formatLongDate(`${key}T12:00:00Z`), today: key === today };
  });
}

/** Ubica las citas en la semana; las que caen fuera de ella (o sin día visible) se descartan. */
export function toCalendarEvents(
  items: readonly DoctorAppointment[],
  days: readonly CalendarDay[],
  nowMs: number,
): readonly CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const item of items) {
    const day = days.findIndex((candidate) => candidate.key === item.appointmentDate);
    if (day < 0) {
      continue;
    }
    const start = toDecimalHour(item.startTime);
    // La hora de fin local puede ser 00:00 si la cita llega a medianoche: cuenta como fin del día.
    const end = Math.max(start, toDecimalHour(item.endTime) || HOURS_PER_DAY);
    events.push({
      id: item.appointmentId,
      day,
      start,
      duration: end - start,
      title: item.patientName,
      specialty: item.specialtyName,
      status: toUiStatus(item.status),
      live: isLiveNow(item, nowMs),
    });
  }
  return events;
}

/** Horas que dibuja la cuadrícula: de 7:00 a 19:00, ampliadas si alguna cita queda fuera de ese rango. */
export function gridRange(events: readonly CalendarEvent[]): { readonly firstHour: number; readonly hours: number } {
  const first = Math.min(DEFAULT_FIRST_HOUR, ...events.map((event) => Math.floor(event.start)));
  const last = Math.min(HOURS_PER_DAY, Math.max(DEFAULT_LAST_HOUR, ...events.map((event) => Math.ceil(event.start + event.duration))));
  return { firstHour: first, hours: last - first };
}

/** Hora actual del negocio en horas decimales, para la línea de "ahora". */
export function nowDecimalHour(nowMs: number): number {
  return toDecimalHour(formatTime(new Date(nowMs)));
}

/** Fecha del negocio (`yyyy-MM-dd`) de un instante en milisegundos. */
export function todayKey(nowMs: number): string {
  return businessDate(new Date(nowMs));
}
