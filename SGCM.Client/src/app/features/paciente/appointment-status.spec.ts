import { isAppointmentStatus, toUiStatus } from './appointment-status';

describe('appointment-status', () => {
  it('reconoce los cinco estados de la API', () => {
    for (const status of ['pending', 'confirmed', 'rejected', 'cancelled', 'completed']) {
      expect(isAppointmentStatus(status)).toBe(true);
    }
    expect(toUiStatus('pending')).toBe('pendiente');
  });

  it('rechaza lo que no es un estado, incluidas las propiedades heredadas del prototipo', () => {
    for (const value of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'Pending', '', null, undefined]) {
      expect(isAppointmentStatus(value)).toBe(false);
    }
  });
});
