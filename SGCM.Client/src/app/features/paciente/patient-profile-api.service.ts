import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PATIENT_API } from '../../core/http/api-paths';
import { MedicalHistory, PatientProfile, PatientProfileForm, PatientProfileUpdate } from './paciente.models';

const blankToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/** Perfil y historial médico del paciente autenticado. */
@Injectable({ providedIn: 'root' })
export class PatientProfileApiService {
  private readonly http = inject(HttpClient);

  get(): Observable<PatientProfile> {
    return this.http.get<PatientProfile>(PATIENT_API.profile);
  }

  /** Reemplaza los datos editables. Un proveedor sin seguro no lleva póliza. */
  update(form: PatientProfileForm): Observable<void> {
    return this.http.put<void>(PATIENT_API.profile, this.buildUpdate(form));
  }

  /** Cuerpo del PUT: los datos opcionales vacíos viajan como `null`, que es como la API los quita. */
  buildUpdate(form: PatientProfileForm): PatientProfileUpdate {
    return {
      phoneNumber: form.phoneNumber.trim(),
      address: blankToNull(form.address),
      emergencyContactName: blankToNull(form.emergencyContactName),
      emergencyContactPhone: blankToNull(form.emergencyContactPhone),
      insuranceProviderId: form.insuranceProviderId,
      policyNumber: form.insuranceProviderId === null ? null : blankToNull(form.policyNumber),
    };
  }

  /** `true` si el formulario difiere del perfil guardado; sin cambios no se llama a la API. */
  hasChanges(original: PatientProfile, form: PatientProfileForm): boolean {
    const next = this.buildUpdate(form);
    return (
      next.phoneNumber !== original.phoneNumber ||
      next.address !== original.address ||
      next.emergencyContactName !== original.emergencyContactName ||
      next.emergencyContactPhone !== original.emergencyContactPhone ||
      next.insuranceProviderId !== (original.insuranceProvider?.id ?? null) ||
      next.policyNumber !== original.policyNumber
    );
  }

  medicalHistory(): Observable<MedicalHistory> {
    return this.http.get<MedicalHistory>(PATIENT_API.medicalHistory);
  }
}
