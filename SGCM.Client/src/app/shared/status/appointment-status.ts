/** Estados de la cita (AppointmentStatus del backend) con su etiqueta y clase de color. */
export type AppointmentStatus = 'pendiente' | 'confirmada' | 'completada' | 'cancelada' | 'rechazada';

export interface StatusStyle {
  readonly label: string;
  readonly cssClass: string;
}

export const APPOINTMENT_STATUS: Readonly<Record<AppointmentStatus, StatusStyle>> = {
  pendiente: { label: 'Pendiente', cssClass: 'st-pendiente' },
  confirmada: { label: 'Confirmada', cssClass: 'st-confirmada' },
  completada: { label: 'Completada', cssClass: 'st-completada' },
  cancelada: { label: 'Cancelada', cssClass: 'st-cancelada' },
  rechazada: { label: 'Rechazada', cssClass: 'st-rechazada' },
};
