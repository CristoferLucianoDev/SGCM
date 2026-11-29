import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DOCTORS_API } from '../../core/http/api-paths';
import { DoctorProfile, DoctorSearchFilters, DoctorSearchPage } from './doctor.models';

/** Médicos por página en el buscador público. */
export const DOCTORS_PAGE_SIZE = 8;

/** Directorio público de médicos. */
@Injectable({ providedIn: 'root' })
export class DoctorsApiService {
  private readonly http = inject(HttpClient);

  /** Busca médicos; los filtros vacíos no se envían. */
  search(filters: DoctorSearchFilters): Observable<DoctorSearchPage> {
    let params = new HttpParams().set('pageNumber', filters.pageNumber).set('pageSize', DOCTORS_PAGE_SIZE);
    const name = filters.search.trim();
    if (name.length > 0) {
      params = params.set('search', name);
    }
    if (filters.specialtyId !== null) {
      params = params.set('specialtyId', filters.specialtyId);
    }
    if (filters.provinceId !== null) {
      params = params.set('provinceId', filters.provinceId);
    }
    if (filters.municipalityId !== null) {
      params = params.set('municipalityId', filters.municipalityId);
    }
    return this.http.get<DoctorSearchPage>(DOCTORS_API.search, { params });
  }

  /** Perfil público; la API responde 404 si el médico no existe o no tiene perfil visible. */
  getProfile(doctorId: number): Observable<DoctorProfile> {
    return this.http.get<DoctorProfile>(DOCTORS_API.profile(doctorId));
  }
}
