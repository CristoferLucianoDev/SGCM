import { CatalogItem } from '../../shared/catalogs/catalog.models';
import { DoctorProfile } from '../publico/doctor.models';

/** Estados de una cita tal como los envía la API. */
export type AppointmentStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'completed';

/** Una cita del listado del paciente (GET /api/patients/me/appointments). */
export interface PatientAppointment {
  readonly appointmentId: number;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly doctorId: number;
  readonly doctorName: string;
  readonly specialtyId: number;
  readonly specialtyName: string;
  readonly status: AppointmentStatus;
}

export interface AppointmentsPage {
  readonly items: readonly PatientAppointment[];
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

/** Filtros del listado; la API ordena siempre de la cita más reciente a la más antigua. */
export interface AppointmentsQuery {
  readonly status: AppointmentStatus | null;
  /** Fecha local inicial `yyyy-MM-dd`, incluida. */
  readonly from: string | null;
  /** Fecha local final `yyyy-MM-dd`, incluida. */
  readonly to: string | null;
  readonly pageNumber: number;
  readonly pageSize?: number;
}

/** Acciones que la API permite al paciente sobre una cita (el front solo las muestra). */
export type AllowedAction = 'cancel' | 'reschedule' | 'changeDoctor' | 'confirm' | 'reject' | 'extend' | 'complete';

/** Detalle de GET /api/patients/me/appointments/{id}. */
export interface PatientAppointmentDetail {
  readonly appointment: PatientAppointment;
  readonly reasonForVisit: string | null;
  readonly statusReason: string | null;
  readonly allowedActions: readonly string[];
  readonly confirmationDeadline: string | null;
  readonly minutesUntilConfirmationDeadline: number | null;
  readonly doctorProfile: DoctorProfile | null;
}

/** Horario libre en UTC. */
export interface AvailableSlot {
  readonly startsAt: string;
  readonly endsAt: string;
}

export interface AvailableSlotsResponse {
  readonly items: readonly AvailableSlot[];
}

/** Médico asignado al horario elegido cuando el paciente no elige médico. */
export interface DoctorAssignment {
  readonly doctorId: number;
  readonly doctorName: string;
  readonly consultationFee: number;
}

export interface AssignmentQuery {
  readonly specialtyId: number;
  readonly startsAt: string;
  readonly provinceId: number | null;
  readonly municipalityId: number | null;
}

/** Cuerpo de POST /api/appointments. */
export interface AppointmentRequestBody {
  readonly specialtyId: number;
  readonly startsAt: string;
  readonly doctorId: number | null;
  readonly assignedDoctorId: number | null;
  readonly provinceId: number | null;
  readonly municipalityId: number | null;
  readonly reasonForVisit: string | null;
}

export interface RequestedAppointment {
  readonly appointmentId: number;
  readonly doctorId: number;
  readonly doctorName: string;
  readonly consultationFee: number;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly doctorChanged: boolean;
}

/** Versión de un registro clínico. */
export interface MedicalHistoryVersion {
  readonly id: number;
  readonly diagnosis: string | null;
  readonly treatment: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
}

export interface MedicalHistoryEntry {
  readonly appointmentId: number;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: string;
  readonly doctorId: number;
  readonly doctorName: string;
  readonly specialtyName: string;
  readonly hasMedicalRecord: boolean;
  readonly currentVersion: MedicalHistoryVersion | null;
  readonly previousVersions: readonly MedicalHistoryVersion[];
}

export interface MedicalHistory {
  readonly patientId: number;
  readonly entries: readonly MedicalHistoryEntry[];
}

/** Perfil del paciente (GET /api/patients/me). */
export interface PatientProfile {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly birthDate: string;
  readonly phoneNumber: string;
  readonly address: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly insuranceProvider: CatalogItem | null;
  readonly policyNumber: string | null;
}

/** Datos editables del perfil, tal como los escribe el paciente. */
export interface PatientProfileForm {
  readonly phoneNumber: string;
  readonly address: string;
  readonly emergencyContactName: string;
  readonly emergencyContactPhone: string;
  readonly insuranceProviderId: number | null;
  readonly policyNumber: string;
}

/** Cuerpo de PUT /api/patients/me: reemplaza los datos editables; un opcional en `null` lo quita. */
export interface PatientProfileUpdate {
  readonly phoneNumber: string;
  readonly address: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly insuranceProviderId: number | null;
  readonly policyNumber: string | null;
}
