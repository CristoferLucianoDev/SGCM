import { AppointmentRow } from '../../../shared/mock/appointment-rows';

export const REPORT_TYPES: readonly string[] = ['Todas las citas', 'Completadas', 'Canceladas', 'Pendientes'];
export const REPORT_SPECIALTIES: readonly string[] = ['Todas', 'Cardiología', 'Medicina interna'];
export const REPORT_SORTS: readonly string[] = ['Fecha', 'Paciente', 'Estado'];
export const REPORT_DIRECTIONS: readonly string[] = ['Ascendente', 'Descendente'];
export const REPORT_PAGE_SIZE = 4;
export const REPORT_TOTAL = 18;

/** Filas de ejemplo del reporte de citas completadas de noviembre. */
export const REPORT_ROWS: readonly AppointmentRow[] = [
  { date: '2026-11-30', time: '8:00 a 10:00', person: 'Rosa Jiménez', specialty: 'Cardiología', status: 'completada' },
  { date: '2026-11-27', time: '14:00 a 16:00', person: 'Ramón Guerrero', specialty: 'Cardiología', status: 'completada' },
  { date: '2026-11-26', time: '9:00 a 11:00', person: 'Héctor Núñez', specialty: 'Medicina interna', status: 'completada' },
  { date: '2026-11-24', time: '12:00 a 15:00', person: 'Carolina Taveras', specialty: 'Cardiología', status: 'completada' },
];
