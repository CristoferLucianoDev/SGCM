import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DoctorAppointmentsApiService } from './doctor-appointments-api.service';
import { DoctorAppointmentsQuery } from './medico.models';

const BASE: DoctorAppointmentsQuery = {
  statuses: [], from: null, to: null, patientName: '', sort: 'ascending', pageNumber: 1,
};

describe('DoctorAppointmentsApiService', () => {
  let api: DoctorAppointmentsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(DoctorAppointmentsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sin estados ni filtros solo envía la página y el orden: la API devuelve la agenda', () => {
    api.list(BASE).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/appointments');
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('from')).toBe(false);
    expect(request.request.params.has('patientName')).toBe(false);
    expect(request.request.params.get('sort')).toBe('ascending');
    expect(request.request.params.get('pageNumber')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('10');
    request.flush({ items: [], pageNumber: 1, pageSize: 10, totalCount: 0 });
  });

  it('repite el parámetro status por cada estado pedido y envía los filtros que hay', () => {
    api.list({
      ...BASE, statuses: ['confirmed', 'completed'], from: '2026-12-01', to: '2026-12-31', patientName: ' maria ', sort: 'descending',
    }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/appointments');
    expect(request.request.params.getAll('status')).toEqual(['confirmed', 'completed']);
    expect(request.request.params.get('from')).toBe('2026-12-01');
    expect(request.request.params.get('to')).toBe('2026-12-31');
    expect(request.request.params.get('patientName')).toBe('maria');
    expect(request.request.params.get('sort')).toBe('descending');
    request.flush({ items: [], pageNumber: 1, pageSize: 10, totalCount: 0 });
  });

  it('el calendario pide el rango y devuelve solo las citas', () => {
    let result: readonly unknown[] = [];

    api.calendar('2026-11-30', '2026-12-06').subscribe((items) => (result = items));
    const request = http.expectOne((r) => r.url === '/api/doctors/me/appointments/calendar');
    expect(request.request.params.get('from')).toBe('2026-11-30');
    expect(request.request.params.get('to')).toBe('2026-12-06');
    request.flush({ items: [{ appointmentId: 1 }] });

    expect(result).toEqual([{ appointmentId: 1 }]);
  });

  it('rechaza y cancela enviando el motivo sin espacios en los extremos', () => {
    api.reject(4, '  No atiendo ese día ').subscribe();
    api.cancel(5, ' Urgencia ').subscribe();

    const reject = http.expectOne('/api/doctors/me/appointments/4/reject');
    const cancel = http.expectOne('/api/doctors/me/appointments/5/cancel');
    expect(reject.request.body).toEqual({ reason: 'No atiendo ese día' });
    expect(cancel.request.body).toEqual({ reason: 'Urgencia' });
    reject.flush(null, { status: 204, statusText: 'No Content' });
    cancel.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('confirma, completa, reprograma y extiende con la ruta y el cuerpo del contrato', () => {
    api.confirm(1).subscribe();
    api.complete(2).subscribe();
    api.reschedule(3, '2026-12-04T13:00:00Z').subscribe();
    api.extend(4, 2).subscribe();

    const confirm = http.expectOne('/api/doctors/me/appointments/1/confirm');
    const complete = http.expectOne('/api/doctors/me/appointments/2/complete');
    const reschedule = http.expectOne('/api/doctors/me/appointments/3/reschedule');
    const extend = http.expectOne('/api/doctors/me/appointments/4/extend');
    expect(reschedule.request.body).toEqual({ startsAt: '2026-12-04T13:00:00Z' });
    expect(extend.request.body).toEqual({ additionalHours: 2 });
    for (const request of [confirm, complete, reschedule, extend]) {
      expect(request.request.method).toBe('POST');
      request.flush(null, { status: 204, statusText: 'No Content' });
    }
  });

  it('el registro clínico envía null en las partes vacías: cada guardado es una versión nueva', () => {
    api.saveMedicalRecord(9, { diagnosis: ' Hipertensión ', treatment: '   ', notes: '' }).subscribe();

    const request = http.expectOne('/api/doctors/me/appointments/9/medical-record');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ diagnosis: 'Hipertensión', treatment: null, notes: null });
    request.flush({});
  });

  it('pide la vista previa de la plantilla y programa el recordatorio con la plantilla de referencia', () => {
    api.reminderPreview(9, 3).subscribe();
    api.scheduleReminder(9, ' Te esperamos ', '2026-12-03T13:00:00.000Z', 3).subscribe();
    api.scheduleReminder(9, 'Libre', null, null).subscribe();

    const preview = http.expectOne((r) => r.url === '/api/doctors/me/appointments/9/reminders/preview');
    expect(preview.request.params.get('templateId')).toBe('3');
    const bodies = http.match('/api/doctors/me/appointments/9/reminders').map((r) => r.request.body);
    expect(bodies).toEqual([
      { message: 'Te esperamos', scheduledAt: '2026-12-03T13:00:00.000Z', templateId: 3 },
      { message: 'Libre', scheduledAt: null, templateId: null },
    ]);
    preview.flush({});
  });

  it('lee los horarios propios, las plantillas y el historial del paciente', () => {
    let slots: readonly unknown[] = [];

    api.availableSlots().subscribe((items) => (slots = items));
    api.reminderTemplates().subscribe();
    api.patientHistory(12).subscribe();

    http.expectOne('/api/doctors/me/available-slots').flush({ items: [{ startsAt: 'a', endsAt: 'b' }] });
    const templates = http.expectOne((r) => r.url === '/api/doctors/me/reminder-templates');
    expect(templates.request.params.get('pageSize')).toBe('100');
    templates.flush({ items: [], pageNumber: 1, pageSize: 100, totalCount: 0 });
    http.expectOne('/api/doctors/me/patients/12/medical-history').flush({ patientId: 12, entries: [] });
    expect(slots).toEqual([{ startsAt: 'a', endsAt: 'b' }]);
  });
});
