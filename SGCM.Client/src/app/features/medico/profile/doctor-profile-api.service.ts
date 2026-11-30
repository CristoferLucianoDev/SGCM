import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DOCTOR_API } from '../../../core/http/api-paths';
import { MyDoctorProfile, DoctorProfileUpdate } from './doctor-profile.models';

/** Perfil del médico autenticado y sus especialidades. */
@Injectable({ providedIn: 'root' })
export class DoctorProfileApiService {
  private readonly http = inject(HttpClient);

  get(): Observable<MyDoctorProfile> {
    return this.http.get<MyDoctorProfile>(DOCTOR_API.profile);
  }

  /** Reemplaza los datos editables; nombre, apellido, licencia y correo no se envían porque la API no los edita. */
  update(profile: DoctorProfileUpdate): Observable<void> {
    return this.http.put<void>(DOCTOR_API.profile, {
      phoneNumber: profile.phoneNumber.trim(),
      provinceId: profile.provinceId,
      municipalityId: profile.municipalityId,
      addressLine: profile.addressLine.trim(),
      consultationFee: profile.consultationFee,
      yearsOfExperience: profile.yearsOfExperience,
      biography: profile.biography.trim(),
    });
  }

  addSpecialty(specialtyId: number): Observable<void> {
    return this.http.post<void>(DOCTOR_API.specialty(specialtyId), null);
  }

  /** La API rechaza quitar la última especialidad con `Doctor.CannotRemoveLastSpecialty`. */
  removeSpecialty(specialtyId: number): Observable<void> {
    return this.http.delete<void>(DOCTOR_API.specialty(specialtyId));
  }

  /** `true` si el formulario difiere del perfil guardado; sin cambios no se llama a la API. */
  hasChanges(original: MyDoctorProfile, form: DoctorProfileUpdate): boolean {
    return (
      form.phoneNumber.trim() !== original.phoneNumber ||
      form.provinceId !== original.province.id ||
      form.municipalityId !== original.municipality.id ||
      form.addressLine.trim() !== original.addressLine ||
      form.consultationFee !== original.consultationFee ||
      form.yearsOfExperience !== original.yearsOfExperience ||
      form.biography.trim() !== original.biography
    );
  }
}
