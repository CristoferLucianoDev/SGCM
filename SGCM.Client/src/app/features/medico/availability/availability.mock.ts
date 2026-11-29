export interface WeeklySchedule {
  readonly days: string;
  readonly from: string;
  readonly to: string;
  readonly validity: string;
}

export interface WeekBlock {
  readonly date: string;
  readonly hours: string;
  readonly open: boolean;
}

export const WEEKLY_SCHEDULES: readonly WeeklySchedule[] = [
  { days: 'Lunes, martes y jueves', from: '8:00', to: '16:00', validity: '1 nov 2026 a 28 feb 2027' },
  { days: 'Miércoles', from: '8:00', to: '14:00', validity: 'Desde 1 nov 2026, sin fin' },
  { days: 'Viernes', from: '10:00', to: '18:00', validity: 'Desde 1 nov 2026, sin fin' },
];

export const WEEK_BLOCKS: readonly WeekBlock[] = [
  { date: 'Lun 30 nov', hours: '8:00 a 16:00', open: true },
  { date: 'Mar 1 dic', hours: '8:00 a 16:00', open: true },
  { date: 'Mié 2 dic', hours: '8:00 a 14:00', open: false },
  { date: 'Jue 3 dic', hours: '8:00 a 16:00', open: true },
  { date: 'Vie 4 dic', hours: '10:00 a 18:00', open: true },
];

export const CLOSE_BLOCK_MOCK = {
  title: 'Cerrar bloque del jueves 3',
  warning: '2 citas activas',
  appointments: ['Carmen Polanco, 8:00 a 10:00, confirmada', 'Ana Lucía Féliz, 9:00 a 11:00, pendiente'],
  reason: 'Congreso de cardiología',
  missingWords: 'Faltan 27 palabras.',
};
