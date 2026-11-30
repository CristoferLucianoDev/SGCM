import { apiTimeToHour, HOUR_OPTIONS, hourToApiTime, hourToClock } from './hour-options';

describe('hour-options', () => {
  it('ofrece las 24 horas en punto, de 0:00 a 23:00', () => {
    expect(HOUR_OPTIONS).toHaveLength(24);
    expect(HOUR_OPTIONS[0]).toEqual({ value: 0, label: '0:00' });
    expect(HOUR_OPTIONS[23]).toEqual({ value: 23, label: '23:00' });
  });

  it('da la hora en el formato de la API y en el de un reloj', () => {
    expect(hourToApiTime(8)).toBe('08:00:00');
    expect(hourToApiTime(14)).toBe('14:00:00');
    expect(hourToClock(7)).toBe('07:00');
  });

  it('lee la hora de un valor de la API y rechaza lo que no es una hora', () => {
    expect(apiTimeToHour('08:00:00')).toBe(8);
    expect(apiTimeToHour('23:00')).toBe(23);
    expect(apiTimeToHour('24:00:00')).toBeNull();
    expect(apiTimeToHour('ocho')).toBeNull();
  });
});
