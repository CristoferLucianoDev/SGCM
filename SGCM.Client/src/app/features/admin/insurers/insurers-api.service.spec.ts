import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminInsurer, InsurerForm } from '../admin.models';
import { InsurersApiService } from './insurers-api.service';

describe('InsurersApiService', () => {
  let api: InsurersApiService;
  let http: HttpTestingController;
  const humano: AdminInsurer = {
    id: 5, name: 'ARS Humano', contactPhone: '809-555-2000', contactEmail: 'contacto@humano.com.do',
    address: 'Av. Lincoln 1', website: 'https://humano.com.do',
  };
  const unchanged: InsurerForm = {
    name: 'ARS Humano', contactPhone: '809-555-2000', contactEmail: 'contacto@humano.com.do',
    address: 'Av. Lincoln 1', website: 'https://humano.com.do',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(InsurersApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con búsqueda y paginación', () => {
    api.list({ search: ' hum ', pageNumber: 3 }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/insurance-providers');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('hum');
    expect(request.request.params.get('pageNumber')).toBe('3');
    expect(request.request.params.get('pageSize')).toBe('10');
    request.flush({ items: [], pageNumber: 3, pageSize: 10, totalCount: 0 });
  });

  it('registra con los campos recortados y el sitio web vacío como null', () => {
    let id = 0;

    api.register({ ...unchanged, name: ' SeNaSa ', website: '  ' }).subscribe((value) => (id = value));
    const request = http.expectOne('/api/insurance-providers');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'SeNaSa', contactPhone: '809-555-2000', contactEmail: 'contacto@humano.com.do',
      address: 'Av. Lincoln 1', website: null,
    });
    request.flush({ id: 12 });

    expect(id).toBe(12);
  });

  describe('buildPatch', () => {
    it('incluye solo los campos modificados', () => {
      expect(api.buildPatch(humano, { ...unchanged, contactPhone: '809-555-9999', address: 'Otra 2' })).toEqual({
        contactPhone: '809-555-9999', address: 'Otra 2',
      });
    });

    it('devuelve null si no cambió nada, aunque haya espacios sobrantes', () => {
      expect(api.buildPatch(humano, { ...unchanged, name: ' ARS Humano ' })).toBeNull();
    });

    it('envía null cuando se vacía un sitio web que existía, para quitarlo', () => {
      expect(api.buildPatch(humano, { ...unchanged, website: '' })).toEqual({ website: null });
    });

    it('no envía nada si el sitio web seguía vacío', () => {
      expect(api.buildPatch({ ...humano, website: null }, { ...unchanged, website: '' })).toBeNull();
    });

    it('envía el sitio web nuevo cuando antes no tenía', () => {
      expect(api.buildPatch({ ...humano, website: null }, unchanged)).toEqual({ website: 'https://humano.com.do' });
    });
  });

  it('actualiza con PATCH y solo el cuerpo recibido', () => {
    api.update(5, { name: 'ARS Humano Plus' }).subscribe();

    const request = http.expectOne('/api/insurance-providers/5');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ name: 'ARS Humano Plus' });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('propaga el 409 de nombre duplicado', () => {
    let status = 0;

    api.update(5, { name: 'SeNaSa' }).subscribe({ error: (e: { status: number }) => (status = e.status) });
    http.expectOne('/api/insurance-providers/5').flush(
      { title: 'Ya existe un proveedor con ese nombre.', code: 'InsuranceProvider.NameAlreadyInUse' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(status).toBe(409);
  });
});
