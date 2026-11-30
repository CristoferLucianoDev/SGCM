import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReminderPlaceholder } from '../medico.models';
import { ReminderTemplatesApiService } from './reminder-templates-api.service';

describe('ReminderTemplatesApiService', () => {
  let api: ReminderTemplatesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ReminderTemplatesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista la página pedida con el tamaño de página fijo', () => {
    api.list(3).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/reminder-templates');
    expect(request.request.params.get('pageNumber')).toBe('3');
    expect(request.request.params.get('pageSize')).toBe('10');
    request.flush({ items: [], pageNumber: 3, pageSize: 10, totalCount: 0 });
  });

  it('crea y edita con los textos recortados', () => {
    api.create({ name: ' Ayuno ', subject: ' Asunto ', bodyTemplate: ' Hola {PatientName} ' }).subscribe();
    api.update(9, { name: 'Nuevo', subject: 'S', bodyTemplate: 'B' }).subscribe();

    const create = http.expectOne('/api/doctors/me/reminder-templates');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ name: 'Ayuno', subject: 'Asunto', bodyTemplate: 'Hola {PatientName}' });
    create.flush({});

    const update = http.expectOne('/api/doctors/me/reminder-templates/9');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ name: 'Nuevo', subject: 'S', bodyTemplate: 'B' });
    update.flush({});
  });

  it('desactiva con PATCH a la ruta de desactivación', () => {
    api.deactivate(9).subscribe();

    const request = http.expectOne('/api/doctors/me/reminder-templates/9/deactivate');
    expect(request.request.method).toBe('PATCH');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('los marcadores salen de la API y no están escritos en el cliente', () => {
    let items: readonly ReminderPlaceholder[] | undefined;
    api.placeholders().subscribe((value) => (items = value));

    http.expectOne('/api/doctors/me/reminder-templates/placeholders').flush({
      items: [{ placeholder: '{PatientName}', description: 'Nombre del paciente.' }],
    });

    expect(items).toEqual([{ placeholder: '{PatientName}', description: 'Nombre del paciente.' }]);
  });
});
