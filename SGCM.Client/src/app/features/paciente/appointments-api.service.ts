import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, forkJoin, map, Observable, reduce } from 'rxjs';
import { APPOINTMENTS_API, PATIENT_API, SLOTS_API } from '../../core/http/api-paths';
import {
  AppointmentRequestBody, AppointmentsPage, AppointmentsQuery, AssignmentQuery, AvailableSlot, AvailableSlotsResponse,
  DoctorAssignment, PatientAppointment, PatientAppointmentDetail, RequestedAppointment,
} from './paciente.models';

/** Citas por página en la lista del paciente. */
export const APPOINTMENTS_PAGE_SIZE = 10;
/** Máximo de citas por página que acepta la API. */
const MAX_PAGE_SIZE = 100;

/** Citas del paciente autenticado y los horarios con los que las agenda o reprograma. */
@Injectable({ providedIn: 'root' })
export class AppointmentsApiService {
  private readonly http = inject(HttpClient);

  list(query: AppointmentsQuery): Observable<AppointmentsPage> {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize ?? APPOINTMENTS_PAGE_SIZE);
    if (query.status !== null) {
      params = params.set('status', query.status);
    }
    if (query.from !== null) {
      params = params.set('from', query.from);
    }
    if (query.to !== null) {
      params = params.set('to', query.to);
    }
    return this.http.get<AppointmentsPage>(PATIENT_API.appointments, { params });
  }

  /**
   * Citas pendientes y confirmadas desde una fecha del negocio, de la más próxima a la más lejana. El contrato
   * filtra por un solo estado y siempre ordena de la más reciente a la más antigua, sin orden ascendente: por
   * eso se piden los dos estados, se recorren todas sus páginas hasta `totalCount` y se ordena aquí.
   */
  upcoming(from: string): Observable<readonly PatientAppointment[]> {
    return forkJoin([this.allPages('pending', from), this.allPages('confirmed', from)]).pipe(
      map(([pending, confirmed]) =>
        [...pending, ...confirmed].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      ),
    );
  }

  private allPages(status: 'pending' | 'confirmed', from: string): Observable<PatientAppointment[]> {
    const page = (pageNumber: number) => this.list({ status, from, to: null, pageNumber, pageSize: MAX_PAGE_SIZE });
    return page(1).pipe(
      expand((result) => (result.pageNumber * result.pageSize < result.totalCount ? page(result.pageNumber + 1) : EMPTY)),
      reduce((all, result) => [...all, ...result.items], [] as PatientAppointment[]),
    );
  }

  get(id: number): Observable<PatientAppointmentDetail> {
    return this.http.get<PatientAppointmentDetail>(PATIENT_API.appointment(id));
  }

  /** Cancela la cita; el motivo es opcional y el cuerpo viaja siempre, como pide el contrato. */
  cancel(id: number, reason: string): Observable<void> {
    const trimmed = reason.trim();
    return this.http.post<void>(APPOINTMENTS_API.cancel(id), { reason: trimmed === '' ? null : trimmed });
  }

  reschedule(id: number, startsAt: string): Observable<void> {
    return this.http.post<void>(PATIENT_API.reschedule(id), { startsAt });
  }

  request(body: AppointmentRequestBody): Observable<RequestedAppointment> {
    return this.http.post<RequestedAppointment>(APPOINTMENTS_API.base, body);
  }

  /** Médico que el sistema asignaría al horario elegido; no reserva nada. */
  assignDoctor(query: AssignmentQuery): Observable<DoctorAssignment> {
    let params = new HttpParams().set('specialtyId', query.specialtyId).set('startsAt', query.startsAt);
    if (query.provinceId !== null) {
      params = params.set('provinceId', query.provinceId);
    }
    if (query.municipalityId !== null) {
      params = params.set('municipalityId', query.municipalityId);
    }
    return this.http.get<DoctorAssignment>(APPOINTMENTS_API.doctorAssignment, { params });
  }

  slotsByDoctor(doctorId: number): Observable<readonly AvailableSlot[]> {
    return this.http.get<AvailableSlotsResponse>(SLOTS_API.byDoctor(doctorId)).pipe(map((response) => response.items));
  }

  /** Horarios en los que al menos un médico de la especialidad (y de la ubicación, si se filtra) está libre. */
  slotsBySpecialty(
    specialtyId: number,
    provinceId: number | null,
    municipalityId: number | null,
  ): Observable<readonly AvailableSlot[]> {
    let params = new HttpParams().set('specialtyId', specialtyId);
    if (provinceId !== null) {
      params = params.set('provinceId', provinceId);
    }
    if (municipalityId !== null) {
      params = params.set('municipalityId', municipalityId);
    }
    return this.http
      .get<AvailableSlotsResponse>(SLOTS_API.bySpecialty, { params })
      .pipe(map((response) => response.items));
  }
}
