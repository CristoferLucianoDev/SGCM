import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { blockDurationNote, bookingWindowNote } from './rules-notes';
import { SchedulingRules, SchedulingRulesService } from './scheduling-rules.service';

const RULES: SchedulingRules = {
  appointmentDurationHours: 2,
  minimumBlockDurationHours: 6,
  minimumBookingLeadDays: 4,
  bookingHorizonDays: 90,
  patientCancellationDeadlineHours: 24,
  patientRescheduleDeadlineHours: 48,
};

describe('SchedulingRulesService', () => {
  let service: SchedulingRulesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SchedulingRulesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('no tiene reglas hasta que la API responde', () => {
    expect(service.rules()).toBeNull();
  });

  it('pide las reglas una sola vez aunque varias pantallas las pidan a la vez', async () => {
    service.ensureLoaded();
    service.ensureLoaded();

    http.expectOne('/api/scheduling/rules').flush(RULES);
    await Promise.resolve();
    await Promise.resolve();

    expect(service.rules()).toEqual(RULES);
  });

  it('con las reglas ya cargadas no vuelve a pedirlas', async () => {
    service.ensureLoaded();
    http.expectOne('/api/scheduling/rules').flush(RULES);
    await new Promise((resolve) => setTimeout(resolve));

    service.ensureLoaded();

    http.expectNone('/api/scheduling/rules');
  });

  it('si la API no responde, no lanza error, deja las reglas en null y reintenta la próxima vez', async () => {
    service.ensureLoaded();
    http.expectOne('/api/scheduling/rules').flush(null, { status: 503, statusText: 'No disponible' });
    await new Promise((resolve) => setTimeout(resolve));

    expect(service.rules()).toBeNull();

    service.ensureLoaded();
    http.expectOne('/api/scheduling/rules').flush(RULES);
    await new Promise((resolve) => setTimeout(resolve));

    expect(service.rules()).toEqual(RULES);
  });
});

describe('notas con las reglas de la agenda', () => {
  it('la nota de la duración del bloque usa el valor de la API', () => {
    expect(blockDurationNote(RULES)).toBe('El horario debe cubrir al menos 6 horas.');
    expect(blockDurationNote({ ...RULES, minimumBlockDurationHours: 1 })).toBe('El horario debe cubrir al menos 1 hora.');
    expect(blockDurationNote({ ...RULES, minimumBlockDurationHours: 8 })).toContain('8 horas');
  });

  it('la nota de agendar usa la anticipación y el horizonte de la API', () => {
    expect(bookingWindowNote(RULES)).toBe('Puedes agendar con al menos 4 días de anticipación y hasta 90 días hacia adelante.');
    expect(bookingWindowNote({ ...RULES, minimumBookingLeadDays: 1, bookingHorizonDays: 30 })).toBe(
      'Puedes agendar con al menos 1 día de anticipación y hasta 30 días hacia adelante.',
    );
  });

  it('sin anticipación mínima se puede agendar desde hoy', () => {
    expect(bookingWindowNote({ ...RULES, minimumBookingLeadDays: 0 })).toBe('Puedes agendar desde hoy y hasta 90 días hacia adelante.');
  });
});
