import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CATALOG_API } from '../../core/http/api-paths';
import { CatalogApiService } from './catalog-api.service';
import { CatalogPage, Specialty } from './catalog.models';

const PAGE_SIZE = 100;

/** Genera `count` especialidades con ids consecutivos a partir de `firstId`. */
function specialties(firstId: number, count: number): Specialty[] {
  return Array.from({ length: count }, (_, index) => ({
    id: firstId + index,
    name: `Especialidad ${firstId + index}`,
    description: '',
  }));
}

function page(pageNumber: number, items: Specialty[], totalCount: number, pageSize = PAGE_SIZE): CatalogPage<Specialty> {
  return { items, pageNumber, pageSize, totalCount };
}

describe('CatalogApiService', () => {
  let service: CatalogApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CatalogApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const pageRequest =
    (pageNumber: number, pageSize = PAGE_SIZE) =>
    (request: { url: string; params: { get(name: string): string | null } }) =>
      request.url === CATALOG_API.specialties &&
      request.params.get('pageNumber') === String(pageNumber) &&
      request.params.get('pageSize') === String(pageSize);

  it('con totalCount de una sola página no pide más páginas', () => {
    let result: readonly Specialty[] | undefined;
    service.listSpecialties().subscribe((value) => (result = value));

    http.expectOne(pageRequest(1)).flush(page(1, specialties(1, 40), 40));

    expect(result?.length).toBe(40);
    http.expectNone(pageRequest(2));
  });

  it('con totalCount 250 pide las páginas 2 y 3 y concatena los 250 items en orden', () => {
    let result: readonly Specialty[] | undefined;
    service.listSpecialties().subscribe((value) => (result = value));

    http.expectOne(pageRequest(1)).flush(page(1, specialties(1, 100), 250));
    // Se responden en desorden para comprobar que el orden final depende de la página, no de la llegada.
    const third = http.expectOne(pageRequest(3));
    const second = http.expectOne(pageRequest(2));
    third.flush(page(3, specialties(201, 50), 250));
    second.flush(page(2, specialties(101, 100), 250));

    expect(result?.length).toBe(250);
    expect(result?.map((item) => item.id)).toEqual(Array.from({ length: 250 }, (_, index) => index + 1));
  });

  it('si el backend recorta el pageSize a 50 con totalCount 80, pide la página 2 con 50 y devuelve los 80 en orden', () => {
    let result: readonly Specialty[] | undefined;
    service.listSpecialties().subscribe((value) => (result = value));

    http.expectOne(pageRequest(1)).flush(page(1, specialties(1, 50), 80, 50));
    http.expectOne(pageRequest(2, 50)).flush(page(2, specialties(51, 30), 80, 50));

    expect(result?.map((item) => item.id)).toEqual(Array.from({ length: 80 }, (_, index) => index + 1));
  });

  it('si totalCount supera los items pero no hay páginas restantes, emite los items recibidos', () => {
    let result: readonly Specialty[] | undefined;
    let emissions = 0;
    service.listSpecialties().subscribe((value) => {
      result = value;
      emissions++;
    });

    // totalCount 80 con pageSize 100: cabe en una sola página aunque llegaron 50 items.
    http.expectOne(pageRequest(1)).flush(page(1, specialties(1, 50), 80));

    expect(emissions).toBe(1);
    expect(result?.length).toBe(50);
    http.expectNone(pageRequest(2));
  });

  it('si el pageSize devuelto no es positivo, emite los items recibidos sin pedir más páginas', () => {
    let result: readonly Specialty[] | undefined;
    service.listSpecialties().subscribe((value) => (result = value));

    http.expectOne(pageRequest(1)).flush(page(1, specialties(1, 50), 80, 0));

    expect(result?.length).toBe(50);
    http.expectNone(() => true);
  });
});
