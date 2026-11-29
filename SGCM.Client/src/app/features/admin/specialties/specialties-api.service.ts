import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { SPECIALTIES_API } from '../../../core/http/api-paths';
import { AdminSpecialty, CreatedResponse, ListQuery, PageOf, SpecialtyForm } from '../admin.models';
import { buildPatch } from '../partial-update';

export const SPECIALTIES_PAGE_SIZE = 10;
const PATCH_FIELDS = ['name', 'description'] as const;

/** Cuerpo de PATCH /api/specialties/{id}: solo los campos que cambiaron. */
export type SpecialtyPatch = Partial<Record<(typeof PATCH_FIELDS)[number], string>>;

/** Administración del catálogo de especialidades. */
@Injectable({ providedIn: 'root' })
export class SpecialtiesApiService {
  private readonly http = inject(HttpClient);

  /** Especialidades activas e inactivas (`status=All`, que solo el administrador puede pedir). */
  list(query: ListQuery): Observable<PageOf<AdminSpecialty>> {
    let params = new HttpParams()
      .set('status', 'All')
      .set('pageNumber', query.pageNumber)
      .set('pageSize', SPECIALTIES_PAGE_SIZE);
    const search = query.search.trim();
    if (search !== '') {
      params = params.set('search', search);
    }
    return this.http.get<PageOf<AdminSpecialty>>(SPECIALTIES_API.base, { params });
  }

  /** @returns El id de la especialidad creada. */
  create(form: SpecialtyForm): Observable<number> {
    const body: SpecialtyForm = { name: form.name.trim(), description: form.description.trim() };
    return this.http.post<CreatedResponse>(SPECIALTIES_API.base, body).pipe(map((created) => created.id));
  }

  /** Cuerpo del PATCH con los campos modificados, o `null` si no cambió nada. */
  buildPatch(original: AdminSpecialty, edited: SpecialtyForm): SpecialtyPatch | null {
    return buildPatch(original, edited, PATCH_FIELDS);
  }

  update(id: number, patch: SpecialtyPatch): Observable<void> {
    return this.http.patch<void>(SPECIALTIES_API.byId(id), patch);
  }

  activate(id: number): Observable<void> {
    return this.http.patch<void>(SPECIALTIES_API.activate(id), {});
  }

  deactivate(id: number): Observable<void> {
    return this.http.patch<void>(SPECIALTIES_API.deactivate(id), {});
  }
}
