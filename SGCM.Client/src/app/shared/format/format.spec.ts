import { formatMinutes } from './format';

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
