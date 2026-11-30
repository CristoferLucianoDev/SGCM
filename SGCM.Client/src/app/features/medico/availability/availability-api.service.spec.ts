import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AvailabilityApiService, blockRangeOf } from './availability-api.service';
import { SeriesInput } from './availability.models';

const SERIES: SeriesInput = { daysOfWeek: [1, 3], startHour: 8, endHour: 14, startDate: '2026-12-07', endDate: null };

describe('AvailabilityApiService', () => {
  let api: AvailabilityApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AvailabilityApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista las series del médico y devuelve solo los items', () => {
    let result: readonly { id: number }[] | undefined;
    api.listSeries().subscribe((items) => (result = items));

    http.expectOne('/api/doctors/me/availability-series').flush({ items: [{ id: 3 }, { id: 4 }] });

    expect(result?.map((item) => item.id)).toEqual([3, 4]);
  });

  it('crea la serie con las horas en punto en el formato de la API y devuelve su id', () => {
    let id: number | undefined;
    api.createSeries(SERIES).subscribe((value) => (id = value));

    const request = http.expectOne('/api/doctors/me/availability-series');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      daysOfWeek: [1, 3], startTime: '08:00:00', endTime: '14:00:00', startDate: '2026-12-07', endDate: null,
    });
    request.flush({ id: 15 }, { status: 201, statusText: 'Created' });

    expect(id).toBe(15);
  });

  it('edita la serie sin enviar la fecha desde y con el motivo vacío como null', () => {
    api.updateSeries(15, { ...SERIES, endDate: '2027-03-01' }, '   ').subscribe();

    const request = http.expectOne('/api/doctors/me/availability-series/15');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      daysOfWeek: [1, 3], startTime: '08:00:00', endTime: '14:00:00', endDate: '2027-03-01', reason: null,
    });
    request.flush({ effectiveFrom: '2026-12-14', cancelledAppointments: 0 });
  });

  it('el motivo de la edición viaja recortado', () => {
    api.updateSeries(15, SERIES, '  Cambio de consultorio ').subscribe();

    const request = http.expectOne('/api/doctors/me/availability-series/15');
    expect((request.request.body as { reason: string }).reason).toBe('Cambio de consultorio');
    request.flush({ effectiveFrom: '2026-12-14', cancelledAppointments: 1 });
  });

  it('pide los bloques del rango visible', () => {
    api.listBlocks('2026-11-30', '2026-12-06').subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/availability-blocks');
    expect(request.request.params.get('from')).toBe('2026-11-30');
    expect(request.request.params.get('to')).toBe('2026-12-06');
    request.flush({ items: [] });
  });

  it('crea un bloque suelto con fecha y horas en punto', () => {
    api.createBlock({ date: '2026-12-10', startHour: 9, endHour: 15 }).subscribe();

    const request = http.expectOne('/api/doctors/me/availability-blocks');
    expect(request.request.body).toEqual({ date: '2026-12-10', startTime: '09:00:00', endTime: '15:00:00' });
    request.flush({ id: 40 }, { status: 201, statusText: 'Created' });
  });

  it('para cerrar consulta las citas afectadas sin horario nuevo', () => {
    api.affected(40, null).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/availability-blocks/40/affected-appointments');
    expect(request.request.params.has('startsAt')).toBe(false);
    expect(request.request.params.has('endsAt')).toBe(false);
    request.flush({ count: 0, isReasonRequired: false, isShortNotice: false, shortNoticeThresholdHours: 6, minimumShortNoticeWords: 30, appointments: [] });
  });

  it('para reprogramar consulta las citas afectadas con el horario nuevo', () => {
    api.affected(40, { startsAt: '2026-12-10T12:00:00.000Z', endsAt: '2026-12-10T18:00:00.000Z' }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/availability-blocks/40/affected-appointments');
    expect(request.request.params.get('startsAt')).toBe('2026-12-10T12:00:00.000Z');
    expect(request.request.params.get('endsAt')).toBe('2026-12-10T18:00:00.000Z');
    request.flush({ count: 0, isReasonRequired: false, isShortNotice: false, shortNoticeThresholdHours: 6, minimumShortNoticeWords: 30, appointments: [] });
  });

  it('reprograma y cierra con el motivo recortado, o null si no hay', () => {
    api.reschedule(40, { date: '2026-12-10', startHour: 8, endHour: 14 }, ' Congreso ').subscribe();
    api.close(41, '').subscribe();

    const reschedule = http.expectOne('/api/doctors/me/availability-blocks/40');
    expect(reschedule.request.method).toBe('PUT');
    expect(reschedule.request.body).toEqual({ date: '2026-12-10', startTime: '08:00:00', endTime: '14:00:00', reason: 'Congreso' });
    reschedule.flush({ cancelledAppointments: 2 });

    const close = http.expectOne('/api/doctors/me/availability-blocks/41/close');
    expect(close.request.method).toBe('POST');
    expect(close.request.body).toEqual({ reason: null });
    close.flush({ cancelledAppointments: 0 });
  });
});

describe('blockRangeOf', () => {
  it('arma los instantes en la zona del negocio (UTC-4), aunque el navegador esté en otra zona', () => {
    expect(blockRangeOf({ date: '2026-12-10', startHour: 8, endHour: 14 })).toEqual({
      startsAt: '2026-12-10T12:00:00.000Z',
      endsAt: '2026-12-10T18:00:00.000Z',
    });
  });

  it('con una fecha inválida devuelve null', () => {
    expect(blockRangeOf({ date: '', startHour: 8, endHour: 14 })).toBeNull();
  });
});
