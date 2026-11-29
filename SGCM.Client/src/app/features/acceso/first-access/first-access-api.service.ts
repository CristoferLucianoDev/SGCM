import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { SessionResponse } from '../../../core/auth/session.models';
import { AUTH_API, DOCTOR_PROFILE_API, PATIENT_PROFILE_API } from '../../../core/http/api-paths';

/** Cuerpo de POST /api/patients/profile. Los opcionales vacíos viajan como `null`. */
export interface PatientProfilePayload {
  readonly firstName: string;
  readonly lastName: string;
  readonly birthDate: string;
  readonly phoneNumber: string;
  readonly address: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly insuranceProviderId: number | null;
  readonly policyNumber: string | null;
}

/** Cuerpo de POST /api/doctors/profile. */
export interface DoctorProfilePayload {
  readonly firstName: string;
  readonly lastName: string;
  readonly licenseNumber: string;
  readonly phoneNumber: string;
  readonly provinceId: number;
  readonly municipalityId: number;
  readonly addressLine: string;
  readonly consultationFee: number;
  readonly yearsOfExperience: number;
  readonly biography: string;
  readonly specialtyIds: readonly number[];
}

/**
 * Endpoints que cierran un paso pendiente. Cada respuesta trae una sesión nueva: se adopta de
 * inmediato en el `AuthService`, sin pedir otra renovación. El interceptor agrega el encabezado de
 * modo cookie a estas URLs.
 */
@Injectable({ providedIn: 'root' })
export class FirstAccessApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /** Cambia la contraseña temporal del médico (paso `change_password`). */
  changeTemporaryPassword(newPassword: string): Observable<SessionResponse> {
    return this.http
      .post<SessionResponse>(AUTH_API.changeTemporaryPassword, { newPassword })
      .pipe(tap((session) => this.auth.startSession(session.accessToken)));
  }

  /** Crea el perfil del paciente (paso `patient_profile`). */
  completePatientProfile(payload: PatientProfilePayload): Observable<SessionResponse> {
    return this.http
      .post<SessionResponse>(PATIENT_PROFILE_API, payload)
      .pipe(tap((session) => this.auth.startSession(session.accessToken)));
  }

  /** Crea el perfil profesional del médico (paso `doctor_profile`). */
  completeDoctorProfile(payload: DoctorProfilePayload): Observable<SessionResponse> {
    return this.http
      .post<SessionResponse>(DOCTOR_PROFILE_API, payload)
      .pipe(tap((session) => this.auth.startSession(session.accessToken)));
  }
}
