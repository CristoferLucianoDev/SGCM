import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { CATALOG_API } from '../../core/http/api-paths';
import { CatalogItem, CatalogPage, InsuranceProvider, Specialty } from './catalog.models';

/** Máximo que acepta el backend por página; los catálogos caben en una sola. */
const CATALOG_PAGE_SIZE = 100;

/** Catálogos públicos que alimentan los filtros del buscador y los formularios del primer acceso. */
@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);

  /** Especialidades activas. */
  listSpecialties(): Observable<readonly Specialty[]> {
    return this.http
      .get<CatalogPage<Specialty>>(CATALOG_API.specialties, { params: pageParams() })
      .pipe(map((page) => page.items));
  }

  /** Proveedores de seguros activos. */
  listInsuranceProviders(): Observable<readonly InsuranceProvider[]> {
    return this.http
      .get<CatalogPage<InsuranceProvider>>(CATALOG_API.insuranceProviders, { params: pageParams() })
      .pipe(map((page) => page.items));
  }

  listProvinces(): Observable<readonly CatalogItem[]> {
    return this.http.get<readonly CatalogItem[]>(CATALOG_API.provinces);
  }

  /** Municipios de una provincia; la API responde 404 si la provincia no existe. */
  listMunicipalities(provinceId: number): Observable<readonly CatalogItem[]> {
    return this.http.get<readonly CatalogItem[]>(CATALOG_API.municipalities(provinceId));
  }
}

function pageParams(): HttpParams {
  return new HttpParams().set('pageNumber', 1).set('pageSize', CATALOG_PAGE_SIZE);
}
