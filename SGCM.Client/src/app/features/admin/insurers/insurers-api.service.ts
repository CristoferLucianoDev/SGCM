import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { INSURERS_API } from '../../../core/http/api-paths';
import { AdminInsurer, CreatedResponse, InsurerForm, ListQuery, PageOf } from '../admin.models';
import { buildPatch } from '../partial-update';

export const INSURERS_PAGE_SIZE = 10;
const PATCH_FIELDS = ['name', 'contactPhone', 'contactEmail', 'address', 'website'] as const;

/**
 * Cuerpo de PATCH /api/insurance-providers/{id}: solo los campos que cambiaron. Un sitio web
 * `null` lo quita.
 */
export type InsurerPatch = Partial<Record<Exclude<(typeof PATCH_FIELDS)[number], 'website'>, string>> & {
  website?: string | null;
};

/** Administración de proveedores de seguros. */
@Injectable({ providedIn: 'root' })
export class InsurersApiService {
  private readonly http = inject(HttpClient);

  /** Proveedores activos, ordenados por nombre. La API no tiene activar ni desactivar proveedores. */
  list(query: ListQuery): Observable<PageOf<AdminInsurer>> {
    let params = new HttpParams().set('pageNumber', query.pageNumber).set('pageSize', INSURERS_PAGE_SIZE);
    const search = query.search.trim();
    if (search !== '') {
      params = params.set('search', search);
    }
    return this.http.get<PageOf<AdminInsurer>>(INSURERS_API.base, { params });
  }

  /** @returns El id del proveedor registrado. El sitio web vacío no se envía. */
  register(form: InsurerForm): Observable<number> {
    const website = form.website.trim();
    const body = {
      name: form.name.trim(),
      contactPhone: form.contactPhone.trim(),
      contactEmail: form.contactEmail.trim(),
      address: form.address.trim(),
      website: website === '' ? null : website,
    };
    return this.http.post<CreatedResponse>(INSURERS_API.base, body).pipe(map((created) => created.id));
  }

  /** Cuerpo del PATCH con los campos modificados, o `null` si no cambió nada. */
  buildPatch(original: AdminInsurer, edited: InsurerForm): InsurerPatch | null {
    const patch = buildPatch(original, edited, PATCH_FIELDS);
    if (patch === null) {
      return null;
    }
    // Un sitio web vaciado se envía como null, que es como la API lo quita.
    return patch.website === '' ? { ...patch, website: null } : patch;
  }

  update(id: number, patch: InsurerPatch): Observable<void> {
    return this.http.patch<void>(INSURERS_API.byId(id), patch);
  }
}
