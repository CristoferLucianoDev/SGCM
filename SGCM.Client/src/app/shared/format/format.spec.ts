import { formatClock, formatMinutes } from './format';

describe('formatMinutes', () => {
  it('muestra minutos, horas o ambos según corresponda', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(200)).toBe('3 h 20 min');
  });

  it('un valor negativo o fraccionario no da tiempos raros', () => {
    expect(formatMinutes(-5)).toBe('0 min');
    expect(formatMinutes(59.9)).toBe('59 min');
  });
});

describe('formatClock', () => {
  it('muestra la hora de la API sin ceros a la izquierda y conserva los minutos', () => {
    expect(formatClock('08:00:00')).toBe('8:00');
    expect(formatClock('14:30')).toBe('14:30');
    expect(formatClock('00:00:00')).toBe('0:00');
  });

  it('si no tiene formato de hora, lo devuelve tal cual', () => {
    expect(formatClock('mediodia')).toBe('mediodia');
  });
});
