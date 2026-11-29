import { AppointmentStatus as UiStatus } from '../../shared/status/appointment-status';
import { AppointmentStatus } from './paciente.models';

/** Estado de la API (en inglés) y el que usa la insignia de la interfaz (en español). */
const TO_UI: Readonly<Record<AppointmentStatus, UiStatus>> = {
  pending: 'pendiente',
  confirmed: 'confirmada',
  rejected: 'rechazada',
  cancelled: 'cancelada',
  completed: 'completada',
};

export function toUiStatus(status: AppointmentStatus): UiStatus {
  return TO_UI[status];
}

/** Opciones del filtro de estado: `null` es "Todos". El orden y las etiquetas son los del prototipo. */
export const STATUS_OPTIONS: readonly { readonly value: AppointmentStatus | null; readonly label: string }[] = [
  { value: null, label: 'Todos' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'completed', label: 'Completada' },
  { value: 'cancelled', label: 'Cancelada' },
  { value: 'rejected', label: 'Rechazada' },
];

export function isAppointmentStatus(value: string | null | undefined): value is AppointmentStatus {
  // hasOwn y no `in`: valores como "constructor" o "toString" heredados del prototipo no son estados.
  return typeof value === 'string' && Object.hasOwn(TO_UI, value);
}
