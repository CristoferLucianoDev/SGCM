import { AppointmentRow } from '../../../shared/mock/appointment-rows';

/** Citas de ejemplo del médico; se reemplazan por GET de sus citas. */
export const DOCTOR_APPOINTMENTS: readonly AppointmentRow[] = [
  { date: '2026-12-07', time: '14:00 a 16:00', person: 'Luis Ventura', specialty: 'Cardiología', status: 'pendiente' },
  { date: '2026-12-04', time: '14:00 a 16:00', person: 'Ramón Guerrero', specialty: 'Cardiología', status: 'confirmada' },
  { date: '2026-12-03', time: '9:00 a 11:00', person: 'Ana Lucía Féliz', specialty: 'Medicina interna', status: 'pendiente' },
  { date: '2026-12-02', time: '9:00 a 11:00', person: 'Miguel Santana', specialty: 'Cardiología', status: 'cancelada' },
  { date: '2026-12-01', time: '12:00 a 15:00', person: 'Carolina Taveras', specialty: 'Cardiología', status: 'confirmada' },
  { date: '2026-12-01', time: '8:00 a 10:00', person: 'Pedro Almánzar', specialty: 'Cardiología', status: 'pendiente' },
  { date: '2026-11-30', time: '10:00 a 12:00', person: 'María Rodríguez', specialty: 'Cardiología', status: 'confirmada' },
  { date: '2026-11-30', time: '8:00 a 10:00', person: 'Rosa Jiménez', specialty: 'Cardiología', status: 'completada' },
];

export const ORDER_OPTIONS: readonly string[] = ['Más antiguas primero', 'Más recientes primero'];
export const PAGE_SIZE = 8;
