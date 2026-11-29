import { CalendarEvent } from '../../../shared/calendar-panel/calendar.models';
import { weekEvent } from '../../../shared/mock/week.mock';

/** Citas de la semana del paciente de ejemplo. */
export const PATIENT_EVENTS: readonly CalendarEvent[] = [
  weekEvent(0, 10, 2, { status: 'confirmada', title: 'Dra. Laura Méndez', specialty: 'Cardiología', reason: 'Control de presión arterial.' }),
  weekEvent(1, 16, 2, {
    status: 'cancelada', title: 'Dr. Rafael Peña', specialty: 'Dermatología',
    reason: 'Revisión de lunar en la espalda.', cancelReason: 'La paciente canceló: viaje de trabajo.',
  }),
  weekEvent(3, 8, 2, { status: 'confirmada', title: 'Dra. Carmen Polanco', specialty: 'Medicina interna', reason: 'Chequeo anual y resultados de laboratorio.' }),
  weekEvent(4, 14, 2, { status: 'pendiente', title: 'Dr. José Almonte', specialty: 'Endocrinología', reason: 'Seguimiento de tiroides.' }),
];

/** Los días antes de este índice (contando desde el lunes) aún no admiten agendar: se pide con 4 días de antelación. */
export const LOCK_BEFORE_DAY = 4;
export const LOCK_NOTE = 'Desde el viernes 4 puedes agendar';

export const PATIENT_SUMMARY = {
  initials: 'MR', name: 'María Rodríguez', greetingName: 'María',
  insurance: 'ARS Humano, póliza 30-118452', phone: '809-555-0142',
  emergency: 'José Rodríguez, 829-555-0190',
};

export const NEXT_APPOINTMENT = {
  when: 'Jueves 3 de diciembre, 8:00 a 10:00',
  doctor: 'Dra. Carmen Polanco, Medicina interna',
  reminder: 'Te enviaremos un recordatorio 24 horas antes.',
  waiting: 'Tienes 1 solicitud esperando respuesta del médico.',
};
