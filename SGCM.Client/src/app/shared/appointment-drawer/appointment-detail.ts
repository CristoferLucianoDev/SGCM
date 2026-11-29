import { AppointmentStatus } from '../status/appointment-status';

/** Rol desde el que se mira una cita; define quién es "la otra persona" y qué acciones hay. */
export type DrawerRole = 'patient' | 'doctor';

/** Datos de una cita tal como los muestra el panel de detalle. */
export interface AppointmentDetail {
  readonly status: AppointmentStatus;
  /** Médico (si mira el paciente) o paciente (si mira el médico). */
  readonly title: string;
  readonly specialty: string;
  readonly date: string;
  readonly time: string;
  readonly reason: string | null;
  /** Motivo de la cancelación o el rechazo, si la cita terminó así. */
  readonly cancelReason: string | null;
  /** La consulta está en curso ahora mismo (solo la ve el médico). */
  readonly live: boolean;
}
