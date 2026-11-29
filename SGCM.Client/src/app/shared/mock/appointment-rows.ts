import { AppointmentDetail } from '../appointment-drawer/appointment-detail';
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
const DEFAULT_REASON = 'Motivo registrado al agendar.';
const DEFAULT_CANCEL_REASON = 'El médico no tenía disponibilidad por un congreso.';

export const formatRowDate = (iso: string): string => DATE_FORMAT.format(new Date(iso + NOON));

/** Convierte una fila del listado en el detalle que muestra el panel lateral. */
export function rowToDetail(row: AppointmentRow): AppointmentDetail {
  const ended = row.status === 'cancelada' || row.status === 'rechazada';
  return {
    status: row.status,
    title: row.person,
    specialty: row.specialty,
    date: formatRowDate(row.date),
    time: row.time,
    reason: DEFAULT_REASON,
    cancelReason: ended ? DEFAULT_CANCEL_REASON : null,
    live: false,
  };
}
