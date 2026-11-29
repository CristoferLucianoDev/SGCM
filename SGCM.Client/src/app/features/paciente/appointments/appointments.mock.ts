import { AppointmentRow } from '../../../shared/mock/appointment-rows';

/** Citas de ejemplo del paciente; se reemplazan por GET de sus citas. */
export const PATIENT_APPOINTMENTS: readonly AppointmentRow[] = [
  { date: '2026-12-04', time: '14:00 a 16:00', person: 'Dr. José Almonte', specialty: 'Endocrinología', status: 'pendiente' },
  { date: '2026-12-03', time: '8:00 a 10:00', person: 'Dra. Carmen Polanco', specialty: 'Medicina interna', status: 'confirmada' },
  { date: '2026-12-01', time: '16:00 a 18:00', person: 'Dr. Rafael Peña', specialty: 'Dermatología', status: 'cancelada' },
  { date: '2026-11-30', time: '10:00 a 12:00', person: 'Dra. Laura Méndez', specialty: 'Cardiología', status: 'confirmada' },
  { date: '2026-11-12', time: '9:00 a 11:00', person: 'Dra. Laura Méndez', specialty: 'Cardiología', status: 'completada' },
  { date: '2026-10-28', time: '13:00 a 15:00', person: 'Dr. Andrés Reyes', specialty: 'Cardiología', status: 'rechazada' },
  { date: '2026-10-15', time: '8:00 a 10:00', person: 'Dra. Carmen Polanco', specialty: 'Medicina interna', status: 'completada' },
];

export const PAGE_SIZE = 20;
