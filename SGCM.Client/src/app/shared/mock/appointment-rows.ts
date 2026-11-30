import { AppointmentStatus } from '../status/appointment-status';

/** Fila de un listado de citas. `person` es el médico (vista del paciente) o el paciente (vista del médico). */
export interface AppointmentRow {
  /** Fecha ISO (AAAA-MM-DD). */
  readonly date: string;
  readonly time: string;
  readonly person: string;
  readonly specialty: string;
  readonly status: AppointmentStatus;
}

export const STATUS_FILTER_OPTIONS: readonly string[] = [
  'Todos', 'Pendiente', 'Confirmada', 'Completada', 'Cancelada', 'Rechazada',
];

const DATE_FORMAT = new Intl.DateTimeFormat('es-DO', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});
/** Se fija el mediodía para que la zona horaria no mueva la fecha al día anterior. */
const NOON = 'T12:00';

export const formatRowDate = (iso: string): string => DATE_FORMAT.format(new Date(iso + NOON));
