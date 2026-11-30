import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DOCTOR_API } from '../../core/http/api-paths';
import { AvailableSlot, AvailableSlotsResponse, MedicalHistory } from '../paciente/paciente.models';
import {
  DoctorAppointment, DoctorAppointmentDetail, DoctorAppointmentsPage, DoctorAppointmentsQuery, DoctorCalendarResponse,
  DoctorSelfProfile, MedicalRecordInput, MedicalRecordVersion, ReminderPreview, ReminderTemplatesPage,
  ScheduledReminder,
} from './medico.models';

/** Citas por página en la lista del médico. */
export const DOCTOR_APPOINTMENTS_PAGE_SIZE = 10;
/** Plantillas que se piden de una vez: las del médico activas más las globales caben de sobra. */
const TEMPLATES_PAGE_SIZE = 100;

/** Agenda del médico autenticado, las acciones sobre sus citas, el registro clínico y los recordatorios. */
@Injectable({ providedIn: 'root' })
export class DoctorAppointmentsApiService {
  private readonly http = inject(HttpClient);

  /** Nombre del médico para el saludo. */
  profile(): Observable<DoctorSelfProfile> {
    return this.http.get<DoctorSelfProfile>(DOCTOR_API.profile);
  }

  list(query: DoctorAppointmentsQuery): Observable<DoctorAppointmentsPage> {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize ?? DOCTOR_APPOINTMENTS_PAGE_SIZE)
      .set('sort', query.sort);
    // Un `status` por estado; sin ninguno la API devuelve la agenda (pendientes y confirmadas).
    for (const status of query.statuses) {
      params = params.append('status', status);
    }
    if (query.from !== null) {
      params = params.set('from', query.from);
    }
    if (query.to !== null) {
      params = params.set('to', query.to);
    }
    if (query.patientName.trim() !== '') {
      params = params.set('patientName', query.patientName.trim());
    }
    return this.http.get<DoctorAppointmentsPage>(DOCTOR_API.appointments, { params });
  }

  /** Todas las citas activas entre dos fechas locales (hasta 31 días), sin paginar. */
  calendar(from: string, to: string): Observable<readonly DoctorAppointment[]> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<DoctorCalendarResponse>(DOCTOR_API.calendar, { params }).pipe(map((response) => response.items));
  }

  get(id: number): Observable<DoctorAppointmentDetail> {
    return this.http.get<DoctorAppointmentDetail>(DOCTOR_API.appointment(id));
  }

  confirm(id: number): Observable<void> {
    return this.http.post<void>(DOCTOR_API.action(id, 'confirm'), null);
  }

  complete(id: number): Observable<void> {
    return this.http.post<void>(DOCTOR_API.action(id, 'complete'), null);
  }

  /** El motivo viaja tal cual (sin espacios en los extremos): la API decide si es suficiente. */
  reject(id: number, reason: string): Observable<void> {
    return this.http.post<void>(DOCTOR_API.action(id, 'reject'), { reason: reason.trim() });
  }

  cancel(id: number, reason: string): Observable<void> {
    return this.http.post<void>(DOCTOR_API.action(id, 'cancel'), { reason: reason.trim() });
  }

  reschedule(id: number, startsAt: string): Observable<void> {
    return this.http.post<void>(DOCTOR_API.action(id, 'reschedule'), { startsAt });
  }

  extend(id: number, additionalHours: number): Observable<void> {
    return this.http.post<void>(DOCTOR_API.action(id, 'extend'), { additionalHours });
  }

  /** Horarios libres del propio médico para reprogramar una cita. */
  availableSlots(): Observable<readonly AvailableSlot[]> {
    return this.http.get<AvailableSlotsResponse>(DOCTOR_API.availableSlots).pipe(map((response) => response.items));
  }

  /** Cada guardado crea una versión nueva del registro clínico; las anteriores se conservan. */
  saveMedicalRecord(id: number, record: MedicalRecordInput): Observable<MedicalRecordVersion> {
    return this.http.post<MedicalRecordVersion>(DOCTOR_API.medicalRecord(id), {
      diagnosis: emptyToNull(record.diagnosis),
      treatment: emptyToNull(record.treatment),
      notes: emptyToNull(record.notes),
    });
  }

  reminderTemplates(): Observable<ReminderTemplatesPage> {
    const params = new HttpParams().set('pageNumber', 1).set('pageSize', TEMPLATES_PAGE_SIZE);
    return this.http.get<ReminderTemplatesPage>(DOCTOR_API.reminderTemplates, { params });
  }

  reminderPreview(id: number, templateId: number): Observable<ReminderPreview> {
    const params = new HttpParams().set('templateId', templateId);
    return this.http.get<ReminderPreview>(DOCTOR_API.reminderPreview(id), { params });
  }

  scheduleReminder(id: number, message: string, scheduledAt: string | null, templateId: number | null): Observable<ScheduledReminder> {
    return this.http.post<ScheduledReminder>(DOCTOR_API.reminders(id), { message: message.trim(), scheduledAt, templateId });
  }

  /** Historial clínico del paciente; la API responde 403 si el médico no tiene citas con él. */
  patientHistory(patientId: number): Observable<MedicalHistory> {
    return this.http.get<MedicalHistory>(DOCTOR_API.patientMedicalHistory(patientId));
  }
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
