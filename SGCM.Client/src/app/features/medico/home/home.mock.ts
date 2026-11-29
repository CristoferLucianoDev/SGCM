import { CalendarAvailability, CalendarEvent } from '../../../shared/calendar-panel/calendar.models';
import { weekEvent } from '../../../shared/mock/week.mock';

/** Citas de la semana del médico de ejemplo. */
export const DOCTOR_EVENTS: readonly CalendarEvent[] = [
  weekEvent(0, 8, 2, { status: 'completada', title: 'Rosa Jiménez', specialty: 'Cardiología', reason: 'Electrocardiograma de control.' }),
  weekEvent(0, 10, 2, { status: 'confirmada', live: true, title: 'María Rodríguez', specialty: 'Cardiología', reason: 'Control de presión arterial.' }),
  weekEvent(0, 13, 2, { status: 'confirmada', title: 'Héctor Núñez', specialty: 'Medicina interna', reason: 'Dolor de cabeza frecuente.' }),
  weekEvent(1, 8, 2, { status: 'pendiente', title: 'Pedro Almánzar', specialty: 'Cardiología', reason: 'Dolor en el pecho al subir escaleras.' }),
  weekEvent(1, 12, 3, { status: 'confirmada', title: 'Carolina Taveras', specialty: 'Cardiología', reason: 'Palpitaciones. Extendida 1 hora.' }),
  weekEvent(2, 9, 2, {
    status: 'cancelada', title: 'Miguel Santana', specialty: 'Cardiología', reason: 'Chequeo general.',
    cancelReason: 'Bloque cerrado por congreso de cardiología.',
  }),
  weekEvent(3, 9, 2, { status: 'pendiente', title: 'Ana Lucía Féliz', specialty: 'Medicina interna', reason: 'Cansancio constante.' }),
  weekEvent(4, 14, 2, { status: 'confirmada', title: 'Ramón Guerrero', specialty: 'Cardiología', reason: 'Resultados de holter.' }),
];

export const DOCTOR_AVAILABILITY: readonly CalendarAvailability[] = [
  { day: 0, start: 8, duration: 8 }, { day: 1, start: 8, duration: 8 },
  { day: 2, start: 8, duration: 6, closed: true, label: 'Cerrado' },
  { day: 3, start: 8, duration: 8 }, { day: 4, start: 10, duration: 8 },
];

export interface PendingRequest {
  readonly patient: string;
  readonly when: string;
  readonly reason: string | null;
  readonly deadline: string;
}

export const PENDING_REQUESTS: readonly PendingRequest[] = [
  { patient: 'Pedro Almánzar', when: 'Martes 1 dic, 8:00 a 10:00. Cardiología.', reason: 'Dolor en el pecho al subir escaleras.', deadline: 'Vence en 6 h' },
  { patient: 'Ana Lucía Féliz', when: 'Jueves 3 dic, 9:00 a 11:00. Medicina interna.', reason: null, deadline: 'Vence en 31 h' },
  { patient: 'Luis Ventura', when: 'Lunes 7 dic, 14:00 a 16:00. Cardiología.', reason: null, deadline: 'Vence en 46 h' },
];

export const DOCTOR_GREETING = 'Agenda de la Dra. Méndez';
