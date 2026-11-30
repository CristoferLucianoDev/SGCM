import { buildWeek, gridRange, isLiveNow, toCalendarEvents, toDecimalHour } from './doctor-agenda';
import { DoctorAppointment } from './medico.models';

const appointment = (overrides: Partial<DoctorAppointment>): DoctorAppointment => ({
  appointmentId: 1, patientId: 2, patientName: 'María Rodríguez', specialtyId: 3, specialtyName: 'Cardiología',
  startsAt: '2026-12-01T14:00:00Z', endsAt: '2026-12-01T16:00:00Z', appointmentDate: '2026-12-01',
  startTime: '10:00:00', endTime: '12:00:00', status: 'confirmed', isInProgress: false, ...overrides,
});

describe('doctor-agenda', () => {
  it('pasa una hora a decimal', () => {
    expect(toDecimalHour('09:30:00')).toBe(9.5);
    expect(toDecimalHour('14:00')).toBe(14);
  });

  it('arma la semana de lunes a domingo y marca hoy', () => {
    const week = buildWeek('2026-11-30', '2026-12-02');

    expect(week.map((day) => day.key)).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
    ]);
    expect(week[0]).toMatchObject({ dow: 'lun', dom: 30 });
    expect(week.filter((day) => day.today).map((day) => day.key)).toEqual(['2026-12-02']);
  });

  it('una consulta está en curso solo si está confirmada y la hora cae entre su inicio y su fin', () => {
    const item = appointment({});
    const start = Date.parse(item.startsAt);

    expect(isLiveNow(item, start - 1)).toBe(false);
    expect(isLiveNow(item, start)).toBe(true);
    expect(isLiveNow(item, Date.parse(item.endsAt))).toBe(false);
    expect(isLiveNow({ ...item, status: 'pending' }, start + 1)).toBe(false);
  });

  it('ubica cada cita en su día con la hora local y descarta las de fuera de la semana', () => {
    const week = buildWeek('2026-11-30', '2026-12-01');
    const events = toCalendarEvents(
      [appointment({}), appointment({ appointmentId: 2, appointmentDate: '2026-12-20' })],
      week,
      Date.parse('2026-12-01T15:00:00Z'),
    );

    expect(events).toEqual([{
      id: 1, day: 1, start: 10, duration: 2, title: 'María Rodríguez', specialty: 'Cardiología', status: 'confirmada', live: true,
    }]);
  });

  it('una cita que termina a medianoche llega hasta el fin del día', () => {
    const [event] = toCalendarEvents([appointment({ startTime: '22:00:00', endTime: '00:00:00' })], buildWeek('2026-11-30', ''), 0);

    expect(event.duration).toBe(2);
  });

  it('la cuadrícula va de 7:00 a 19:00 y se amplía si una cita queda fuera', () => {
    const week = buildWeek('2026-11-30', '');
    const normal = toCalendarEvents([appointment({})], week, 0);
    const early = toCalendarEvents([appointment({ startTime: '05:30:00', endTime: '07:00:00' })], week, 0);
    const late = toCalendarEvents([appointment({ startTime: '19:00:00', endTime: '21:00:00' })], week, 0);

    expect(gridRange(normal)).toEqual({ firstHour: 7, hours: 12 });
    expect(gridRange(early)).toEqual({ firstHour: 5, hours: 14 });
    expect(gridRange(late)).toEqual({ firstHour: 7, hours: 14 });
    expect(gridRange([])).toEqual({ firstHour: 7, hours: 12 });
  });
});
