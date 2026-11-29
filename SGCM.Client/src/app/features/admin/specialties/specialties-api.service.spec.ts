import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminSpecialty } from '../admin.models';
import { SpecialtiesApiService } from './specialties-api.service';

describe('SpecialtiesApiService', () => {
  let api: SpecialtiesApiService;
  let http: HttpTestingController;
  const cardiology: AdminSpecialty = { id: 3, name: 'Cardiología', description: 'Corazón', isActive: true };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(SpecialtiesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista activas e inactivas (status=All) con búsqueda y paginación', () => {
    api.list({ search: '  card ', pageNumber: 2 }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/specialties');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('status')).toBe('All');
    expect(request.request.params.get('search')).toBe('card');
    expect(request.request.params.get('pageNumber')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('10');
    request.flush({ items: [], pageNumber: 2, pageSize: 10, totalCount: 0 });
  });

  it('no envía la búsqueda cuando está vacía', () => {
    api.list({ search: '   ', pageNumber: 1 }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/specialties');
    expect(request.request.params.has('search')).toBe(false);
    request.flush({ items: [], pageNumber: 1, pageSize: 10, totalCount: 0 });
  });

  it('crea con nombre y descripción recortados y devuelve el id', () => {
    let id = 0;

    api.create({ name: '  Neumología ', description: ' Pulmones ' }).subscribe((value) => (id = value));
    const request = http.expectOne('/api/specialties');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Neumología', description: 'Pulmones' });
    request.flush({ id: 9 });

    expect(id).toBe(9);
  });

  describe('buildPatch', () => {
    it('incluye solo los campos modificados', () => {
      expect(api.buildPatch(cardiology, { name: 'Cardiología', description: 'Corazón y vasos' })).toEqual({
        description: 'Corazón y vasos',
      });
      expect(api.buildPatch(cardiology, { name: 'Cardiología clínica', description: 'Corazón' })).toEqual({
        name: 'Cardiología clínica',
      });
    });

    it('incluye ambos si cambiaron los dos', () => {
      expect(api.buildPatch(cardiology, { name: 'A', description: 'B' })).toEqual({ name: 'A', description: 'B' });
    });

    it('ignora los espacios en los extremos y devuelve null si no hay cambios', () => {
      expect(api.buildPatch(cardiology, { name: ' Cardiología ', description: 'Corazón  ' })).toBeNull();
    });
  });

  it('actualiza con PATCH y solo el cuerpo recibido', () => {
    api.update(3, { description: 'Nueva' }).subscribe();

    const request = http.expectOne('/api/specialties/3');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ description: 'Nueva' });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('activa y desactiva con PATCH a su ruta', () => {
    api.activate(3).subscribe();
    api.deactivate(4).subscribe();

    const activate = http.expectOne('/api/specialties/3/activate');
    const deactivate = http.expectOne('/api/specialties/4/deactivate');
    expect(activate.request.method).toBe('PATCH');
    expect(deactivate.request.method).toBe('PATCH');
    activate.flush(null, { status: 204, statusText: 'No Content' });
    deactivate.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('propaga el error 409 de nombre duplicado para que la pantalla lo ubique en su campo', () => {
    let status = 0;

    api.create({ name: 'Cardiología', description: 'x' }).subscribe({ error: (e: { status: number }) => (status = e.status) });
    http.expectOne('/api/specialties').flush(
      { title: 'Ya existe una especialidad con ese nombre.', code: 'Specialty.NameAlreadyInUse' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(status).toBe(409);
  });
});
