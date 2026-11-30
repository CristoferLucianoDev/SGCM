import { AffectedAppointments } from './availability.models';
import { affectedRows, buildBlockConfirm } from './block-confirm';

const NONE: AffectedAppointments = {
  count: 0, isReasonRequired: false, isShortNotice: false, shortNoticeThresholdHours: 6, minimumShortNoticeWords: 30, appointments: [],
};

const WITH_APPOINTMENTS: AffectedAppointments = {
  count: 2, isReasonRequired: true, isShortNotice: false, shortNoticeThresholdHours: 6, minimumShortNoticeWords: 30,
  appointments: [
    { appointmentId: 1, patientName: 'Carmen Polanco', startsAt: '2026-12-10T12:00:00Z', endsAt: '2026-12-10T14:00:00Z' },
    { appointmentId: 2, patientName: 'Ana Féliz', startsAt: '2026-12-10T13:00:00Z', endsAt: '2026-12-10T15:00:00Z' },
  ],
};

const NOOP = (): Promise<void> => Promise.resolve();

describe('block-confirm', () => {
  it('lista cada cita afectada con paciente, fecha y hora del negocio', () => {
    const rows = affectedRows(WITH_APPOINTMENTS);

    expect(rows).toHaveLength(2);
    expect(rows[0][0]).toBe('Carmen Polanco');
    expect(rows[0][1]).toContain('8:00 a 10:00');
    expect(rows[1][1]).toContain('9:00 a 11:00');
  });

  it('sin citas afectadas pide solo la confirmación, sin motivo', () => {
    const options = buildBlockConfirm('close', 'jueves, 8:00 a 16:00', NONE, NOOP);

    expect(options.reason).toBeUndefined();
    expect(options.text).toContain('dejará de ofrecer horarios');
    expect(options.data).toEqual([['Bloque', 'jueves, 8:00 a 16:00']]);
    expect(options.tone).toBe('danger');
    expect(options.confirmLabel).toBe('Cerrar bloque');
  });

  it('con citas afectadas muestra cuáles son y pide el motivo que se envía con la acción', () => {
    const options = buildBlockConfirm('move', 'bloque', WITH_APPOINTMENTS, NOOP);

    expect(options.reason?.label).toBe('Motivo');
    expect(options.reason?.errorCodes?.test('Appointment.StatusReasonRequired')).toBe(true);
    expect(options.reason?.errorCodes?.test('Availability.Overlap')).toBe(false);
    expect(options.text).toContain('2 citas');
    expect(options.data).toHaveLength(3);
    expect(options.tone).toBe('danger');
    expect(options.action).toBe(NOOP);
  });

  it('con poco aviso muestra la advertencia con las palabras mínimas de la API', () => {
    const options = buildBlockConfirm('close', 'bloque', { ...WITH_APPOINTMENTS, isShortNotice: true, minimumShortNoticeWords: 25 }, NOOP);

    expect(options.reason?.hint).toContain('menos de 6 horas');
    expect(options.reason?.hint).toContain('al menos 25 palabras');
  });

  it('mover un bloque sin citas afectadas usa el tono de confirmación', () => {
    expect(buildBlockConfirm('move', 'bloque', NONE, NOOP).tone).toBe('primary');
  });
});
