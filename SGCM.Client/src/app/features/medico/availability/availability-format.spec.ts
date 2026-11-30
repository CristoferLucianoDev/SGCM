import { appointmentsCount, capitalizedWeekday, formatDays, formatValidity } from './availability-format';

describe('availability-format', () => {
  it('escribe los días de una serie en lenguaje corriente', () => {
    expect(formatDays([1])).toBe('Lunes');
    expect(formatDays([1, 4])).toBe('Lunes y jueves');
    expect(formatDays([1, 2, 4])).toBe('Lunes, martes y jueves');
    expect(formatDays([7, 1])).toBe('Lunes y domingo');
  });

  it('pone la inicial en mayúscula al nombre del día', () => {
    expect(capitalizedWeekday(3)).toBe('Miércoles');
    expect(capitalizedWeekday(99)).toBe('');
  });

  it('describe la vigencia con y sin fecha de fin', () => {
    expect(formatValidity({ startDate: '2026-11-01', endDate: null })).toMatch(/^Desde .*, sin fin$/);
    expect(formatValidity({ startDate: '2026-11-01', endDate: '2027-02-28' })).toMatch(/ a /);
  });

  it('usa el singular con una cita', () => {
    expect(appointmentsCount(1)).toBe('1 cita');
    expect(appointmentsCount(3)).toBe('3 citas');
  });
});
