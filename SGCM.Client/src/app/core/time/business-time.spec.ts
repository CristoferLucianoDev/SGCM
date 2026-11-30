import {
  addDays, businessDate, businessHourOf, dayInstant, dayLabel, formatTime, formatTimeRange, mondayOf, todayInBusinessZone, weekdayIndex, weekRangeLabel, businessLocalToIso
} from './business-time';

describe('business-time (America/Santo_Domingo, UTC-4)', () => {
  it('muestra la hora del negocio aunque el instante venga en UTC', () => {
    expect(formatTime('2026-12-04T14:00:00Z')).toBe('10:00');
    expect(formatTime('2026-12-04T18:30:00Z')).toBe('14:30');
    expect(formatTimeRange('2026-12-04T14:00:00Z', '2026-12-04T16:00:00Z')).toBe('10:00 a 12:00');
  });

  it('la fecha del negocio puede ser la del día anterior a la de UTC', () => {
    expect(businessDate('2026-12-05T02:00:00Z')).toBe('2026-12-04');
    expect(businessDate('2026-12-05T04:00:00Z')).toBe('2026-12-05');
  });

  it('"hoy" se calcula en la zona del negocio y no en UTC', () => {
    // 01:30 UTC del 5 de diciembre todavía es el 4 en Santo Domingo.
    expect(todayInBusinessZone(new Date('2026-12-05T01:30:00Z'))).toBe('2026-12-04');
  });

  it('suma días y calcula el día de la semana sin depender de la zona del navegador', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(weekdayIndex('2026-12-07')).toBe(0); // lunes
    expect(weekdayIndex('2026-12-12')).toBe(5); // sábado
    expect(weekdayIndex('2026-12-13')).toBe(6); // domingo
  });

  it('encuentra el lunes de la semana', () => {
    expect(mondayOf('2026-12-04')).toBe('2026-11-30');
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
  });

  it('arma las etiquetas de la vista por semanas', () => {
    expect(dayLabel('2026-12-04')).toBe('Vie 4');
    expect(weekRangeLabel('2026-11-30', '2026-12-05')).toBe('30 nov al 5 dic, 2026');
  });

  it('convierte una fecha y hora del negocio al instante UTC sin depender de la zona del navegador', () => {
    // Santo Domingo no cambia de hora: siempre UTC-4.
    expect(businessLocalToIso('2026-12-04', '09:00')).toBe('2026-12-04T13:00:00.000Z');
    expect(businessLocalToIso('2026-12-04', '22:30')).toBe('2026-12-05T02:30:00.000Z');
    expect(businessLocalToIso('2026-12-04', '')).toBeNull();
    expect(businessLocalToIso('no-es-fecha', '09:00')).toBeNull();
  });
});

describe('hora y día para formularios de disponibilidad', () => {
  it('da la hora del negocio de un instante UTC, de 0 a 23', () => {
    expect(businessHourOf('2026-12-10T12:00:00Z')).toBe(8);
    expect(businessHourOf('2026-12-10T04:00:00Z')).toBe(0);
    expect(businessHourOf('2026-12-10T03:00:00Z')).toBe(23);
  });

  it('un día yyyy-MM-dd como instante cae el mismo día en la zona del negocio', () => {
    expect(businessDate(dayInstant('2026-12-10'))).toBe('2026-12-10');
  });
});
