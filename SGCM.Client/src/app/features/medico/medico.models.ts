import { AppointmentStatus } from '../paciente/paciente.models';

/** Estados por los que se puede filtrar la lista del médico; el resto no se consulta ahí. */
export type DoctorListStatus = 'pending' | 'confirmed' | 'completed';

/** Una cita de la agenda o del calendario del médico (GET /api/doctors/me/appointments). */
export interface DoctorAppointment {
  readonly appointmentId: number;
  readonly patientId: number;
  readonly patientName: string;
  readonly specialtyId: number;
  readonly specialtyName: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly appointmentDate: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly status: AppointmentStatus;
  readonly isInProgress: boolean;
}

export interface DoctorAppointmentsPage {
  readonly items: readonly DoctorAppointment[];
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

export interface DoctorCalendarResponse {
  readonly items: readonly DoctorAppointment[];
}

export type DoctorSort = 'ascending' | 'descending';

/** Filtros del listado. Sin estados, la API devuelve la agenda: pendientes y confirmadas. */
export interface DoctorAppointmentsQuery {
  readonly statuses: readonly DoctorListStatus[];
  /** Fecha local inicial `yyyy-MM-dd`, incluida. */
  readonly from: string | null;
  /** Fecha local final `yyyy-MM-dd`, incluida. */
  readonly to: string | null;
  readonly patientName: string;
  readonly sort: DoctorSort;
  readonly pageNumber: number;
  readonly pageSize?: number;
}

/** Detalle de GET /api/doctors/me/appointments/{id}, en cualquier estado. */
export interface DoctorAppointmentDetail extends DoctorAppointment {
  readonly patientPhoneNumber: string;
  readonly patientEmail: string;
  readonly reasonForVisit: string | null;
  readonly allowedActions: readonly string[];
  readonly confirmationDeadline: string | null;
  readonly minutesUntilConfirmationDeadline: number | null;
  /** Si cancelar exige un motivo extendido (poco aviso). */
  readonly requiresExtendedReason: boolean;
}

/** Texto clínico de una consulta; todas las partes son opcionales, pero al menos una debe tener texto. */
export interface MedicalRecordInput {
  readonly diagnosis: string;
  readonly treatment: string;
  readonly notes: string;
}

/** Versión creada por POST .../medical-record. */
export interface MedicalRecordVersion {
  readonly id: number;
  readonly appointmentId: number;
  readonly diagnosis: string | null;
  readonly treatment: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly isCorrection: boolean;
}

/** Plantilla de recordatorio que el médico puede usar. */
export interface ReminderTemplate {
  readonly id: number;
  readonly name: string;
  readonly subject: string;
  readonly bodyTemplate: string;
  readonly isActive: boolean;
  readonly isReadOnly: boolean;
}

export interface ReminderTemplatesPage {
  readonly items: readonly ReminderTemplate[];
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

/** Plantilla completada con los datos de la cita, lista para editar. */
export interface ReminderPreview {
  readonly templateId: number;
  readonly subject: string;
  readonly message: string;
}

export interface ScheduledReminder {
  readonly id: number;
  readonly appointmentId: number;
  readonly templateId: number | null;
  readonly message: string;
  readonly scheduledAt: string;
}

/** Nombre del médico para el saludo (GET /api/doctors/me/profile). */
export interface DoctorSelfProfile {
  readonly firstName: string;
  readonly lastName: string;
}

/** Marcador que admite el asunto y el cuerpo de una plantilla (GET .../reminder-templates/placeholders). */
export interface ReminderPlaceholder {
  /** Tal como se escribe en la plantilla, por ejemplo `{PatientName}`. */
  readonly placeholder: string;
  readonly description: string;
}

export interface ReminderPlaceholdersResponse {
  readonly items: readonly ReminderPlaceholder[];
}

/** Datos de una plantilla propia al crearla o editarla. */
export interface ReminderTemplateInput {
  readonly name: string;
  readonly subject: string;
  readonly bodyTemplate: string;
}
