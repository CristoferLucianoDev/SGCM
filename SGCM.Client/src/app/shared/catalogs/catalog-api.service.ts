import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { CATALOG_API } from '../../core/http/api-paths';
import { CatalogItem, CatalogPage, InsuranceProvider, Specialty } from './catalog.models';

/** Máximo que acepta el backend por página; si un catálogo lo supera se piden las páginas restantes. */
const CATALOG_PAGE_SIZE = 100;

/** Catálogos públicos que alimentan los filtros del buscador y los formularios del primer acceso. */
@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);

  /** Especialidades activas (catálogo completo). */
  listSpecialties(): Observable<readonly Specialty[]> {
    return this.listAllPages<Specialty>(CATALOG_API.specialties);
  }

  /** Proveedores de seguros activos (catálogo completo). */
  listInsuranceProviders(): Observable<readonly InsuranceProvider[]> {
    return this.listAllPages<InsuranceProvider>(CATALOG_API.insuranceProviders);
  }

  listProvinces(): Observable<readonly CatalogItem[]> {
    return this.http.get<readonly CatalogItem[]>(CATALOG_API.provinces);
  }

  /** Municipios de una provincia; la API responde 404 si la provincia no existe. */
  listMunicipalities(provinceId: number): Observable<readonly CatalogItem[]> {
    return this.http.get<readonly CatalogItem[]>(CATALOG_API.municipalities(provinceId));
  }

  /**
   * Pide la primera página y, si el total supera lo recibido, las restantes en paralelo, conservando el orden.
   * Las páginas restantes se piden con el tamaño que devolvió la primera respuesta: si el backend recortó el
   * pedido, usar otro tamaño desplazaría los límites de página y saltaría elementos.
   */
  private listAllPages<T>(url: string): Observable<readonly T[]> {
    return this.http.get<CatalogPage<T>>(url, { params: pageParams(1, CATALOG_PAGE_SIZE) }).pipe(
      switchMap((first) => {
        if (first.totalCount <= first.items.length || first.pageSize <= 0) {
          return of(first.items);
        }
        const pageCount = Math.ceil(first.totalCount / first.pageSize);
        const remaining = Array.from({ length: pageCount - 1 }, (_, index) =>
          this.http.get<CatalogPage<T>>(url, { params: pageParams(index + 2, first.pageSize) }),
        );
        // forkJoin de una lista vacía se completa sin emitir: sin páginas restantes se devuelve la primera.
        if (remaining.length === 0) {
          return of(first.items);
        }
        return forkJoin(remaining).pipe(map((pages) => [first, ...pages].flatMap((page) => page.items)));
      }),
    );
  }
}

function pageParams(pageNumber: number, pageSize: number): HttpParams {
  return new HttpParams().set('pageNumber', pageNumber).set('pageSize', pageSize);
}
