import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppointmentsApiService } from './appointments-api.service';
import { PatientAppointment } from './paciente.models';

const appointment = (id: number, startsAt: string): PatientAppointment => ({
  appointmentId: id, startsAt, endsAt: startsAt, doctorId: 1, doctorName: 'Dra. Laura', specialtyId: 1,
  specialtyName: 'Cardiología', status: 'pending',
});

describe('AppointmentsApiService', () => {
  let api: AppointmentsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AppointmentsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con el estado, el rango de fechas y la página, sin enviar lo que no se filtra', () => {
    api.list({ status: 'cancelled', from: '2026-12-01', to: null, pageNumber: 2 }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/patients/me/appointments');
    expect(request.request.params.get('status')).toBe('cancelled');
    expect(request.request.params.get('from')).toBe('2026-12-01');
    expect(request.request.params.has('to')).toBe(false);
    expect(request.request.params.get('pageNumber')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('10');
    request.flush({ items: [], pageNumber: 2, pageSize: 10, totalCount: 0 });
  });

  it('las próximas citas reúnen pendientes y confirmadas y las ordenan de la más cercana a la más lejana', () => {
    let result: readonly PatientAppointment[] = [];

    api.upcoming('2026-12-01').subscribe((items) => (result = items));
    const requests = http.match((r) => r.url === '/api/patients/me/appointments');
    expect(requests.map((r) => r.request.params.get('status')).sort()).toEqual(['confirmed', 'pending']);
    expect(requests.every((r) => r.request.params.get('from') === '2026-12-01')).toBe(true);
    for (const request of requests) {
      const items = request.request.params.get('status') === 'pending'
        ? [appointment(1, '2026-12-10T14:00:00Z'), appointment(2, '2026-12-02T14:00:00Z')]
        : [appointment(3, '2026-12-05T14:00:00Z')];
      request.flush({ items, pageNumber: 1, pageSize: 100, totalCount: items.length });
    }

    expect(result.map((item) => item.appointmentId)).toEqual([2, 3, 1]);
  });

  it('las próximas citas recorren todas las páginas hasta totalCount', () => {
    let result: readonly PatientAppointment[] = [];

    api.upcoming('2026-12-01').subscribe((items) => (result = items));
    const pending = http.expectOne((r) => r.params.get('status') === 'pending' && r.params.get('pageNumber') === '1');
    http.expectOne((r) => r.params.get('status') === 'confirmed').flush({ items: [], pageNumber: 1, pageSize: 100, totalCount: 0 });
    pending.flush({ items: [appointment(1, '2026-12-09T14:00:00Z')], pageNumber: 1, pageSize: 1, totalCount: 2 });
    http.expectOne((r) => r.params.get('status') === 'pending' && r.params.get('pageNumber') === '2')
      .flush({ items: [appointment(2, '2026-12-03T14:00:00Z')], pageNumber: 2, pageSize: 1, totalCount: 2 });

    expect(result.map((item) => item.appointmentId)).toEqual([2, 1]);
  });

  it('cancela siempre con cuerpo: el motivo vacío viaja como null', () => {
    api.cancel(7, '   ').subscribe();
    api.cancel(8, ' No podré ir ').subscribe();

    const empty = http.expectOne('/api/appointments/7/cancel');
    const withReason = http.expectOne('/api/appointments/8/cancel');
    expect(empty.request.method).toBe('POST');
    expect(empty.request.body).toEqual({ reason: null });
    expect(withReason.request.body).toEqual({ reason: 'No podré ir' });
    empty.flush(null, { status: 204, statusText: 'No Content' });
    withReason.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('reprograma con el nuevo inicio', () => {
    api.reschedule(7, '2026-12-04T14:00:00Z').subscribe();

    const request = http.expectOne('/api/patients/me/appointments/7/reschedule');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ startsAt: '2026-12-04T14:00:00Z' });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('pide el médico asignado con la especialidad, el horario y los filtros de ubicación', () => {
    api.assignDoctor({ specialtyId: 3, startsAt: '2026-12-04T14:00:00Z', provinceId: 1, municipalityId: null }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/appointments/doctor-assignment');
    expect(request.request.params.get('specialtyId')).toBe('3');
    expect(request.request.params.get('startsAt')).toBe('2026-12-04T14:00:00Z');
    expect(request.request.params.get('provinceId')).toBe('1');
    expect(request.request.params.has('municipalityId')).toBe(false);
    request.flush({ doctorId: 4, doctorName: 'Dr. Reyes', consultationFee: 3000 });
  });

  it('los horarios de una especialidad salen de la ruta sin médico y devuelven los items', () => {
    let slots: readonly unknown[] = [];

    api.slotsBySpecialty(3, null, 11).subscribe((items) => (slots = items));
    const request = http.expectOne((r) => r.url === '/api/doctors/available-slots');
    expect(request.request.params.get('specialtyId')).toBe('3');
    expect(request.request.params.has('provinceId')).toBe(false);
    expect(request.request.params.get('municipalityId')).toBe('11');
    request.flush({ items: [{ startsAt: 'a', endsAt: 'b' }] });

    expect(slots).toEqual([{ startsAt: 'a', endsAt: 'b' }]);
  });

  it('los horarios de un médico salen de su ruta', () => {
    api.slotsByDoctor(5).subscribe();

    http.expectOne('/api/doctors/5/available-slots').flush({ items: [] });
  });

  it('solicita la cita con el cuerpo recibido y propaga el 409 para mostrar el mensaje de la API', () => {
    let status = 0;

    api.request({
      specialtyId: 1, startsAt: 'x', doctorId: null, assignedDoctorId: 4, provinceId: null, municipalityId: null,
      reasonForVisit: null,
    }).subscribe({ error: (e: { status: number }) => (status = e.status) });
    const request = http.expectOne('/api/appointments');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.assignedDoctorId).toBe(4);
    request.flush({ title: 'El horario no está disponible.', code: 'Appointment.SlotUnavailable' }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });
});
