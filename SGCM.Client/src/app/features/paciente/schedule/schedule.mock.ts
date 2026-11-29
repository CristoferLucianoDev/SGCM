export interface DoctorChoice {
  readonly id: string;
  readonly initials: string;
  readonly name: string;
  readonly meta: readonly string[];
  readonly bio: string;
  readonly fee: string;
}

export interface SlotDay {
  readonly label: string;
  readonly month: string;
  readonly hours: readonly string[];
}

export interface SlotWeek {
  readonly range: string;
  readonly days: readonly SlotDay[];
}

export const BOOK_SPECIALTIES: readonly string[] = ['Cardiología', 'Dermatología', 'Endocrinología', 'Medicina interna'];
export const BOOK_PROVINCES: readonly string[] = ['Cualquiera', 'Distrito Nacional', 'Santiago'];
export const BOOK_MUNICIPALITIES: readonly string[] = ['Cualquiera', 'Santo Domingo de Guzmán'];

export const ANY_DOCTOR_ID = 'any';

export const DOCTOR_CHOICES: readonly DoctorChoice[] = [
  {
    id: 'lm', initials: 'LM', name: 'Dra. Laura Méndez',
    meta: ['Cardiología, Medicina interna', 'Piantini', '14 años de experiencia'],
    bio: 'Cardióloga clínica con enfoque en hipertensión y prevención cardiovascular.', fee: 'RD$ 3,500',
  },
  {
    id: 'ar', initials: 'AR', name: 'Dr. Andrés Reyes',
    meta: ['Cardiología', 'Naco', '9 años de experiencia'],
    bio: 'Ecocardiografía y seguimiento de pacientes con arritmias.', fee: 'RD$ 3,000',
  },
];

/**
 * Horarios libres por semana, de lunes a sábado. Un día sin horas libres (lleno, antes del plazo
 * mínimo o sin consulta) no se muestra.
 */
export const SLOT_WEEKS: readonly SlotWeek[] = [
  {
    range: '30 nov al 5 dic, 2026',
    days: [
      { label: 'Lun 30', month: 'nov', hours: [] }, { label: 'Mar 1', month: 'dic', hours: [] },
      { label: 'Mié 2', month: 'dic', hours: [] }, { label: 'Jue 3', month: 'dic', hours: [] },
      { label: 'Vie 4', month: 'dic', hours: ['10:00', '14:00'] }, { label: 'Sáb 5', month: 'dic', hours: [] },
    ],
  },
  {
    range: '7 al 12 de diciembre, 2026',
    days: [
      { label: 'Lun 7', month: 'dic', hours: ['8:00', '9:00', '12:00', '13:00', '14:00'] },
      { label: 'Mar 8', month: 'dic', hours: ['8:00', '10:00', '14:00'] },
      { label: 'Mié 9', month: 'dic', hours: ['8:00', '9:00', '10:00'] },
      { label: 'Jue 10', month: 'dic', hours: [] },
      { label: 'Vie 11', month: 'dic', hours: ['10:00', '12:00', '14:00', '15:00'] },
      { label: 'Sáb 12', month: 'dic', hours: [] },
    ],
  },
  {
    range: '14 al 19 de diciembre, 2026',
    days: [
      { label: 'Lun 14', month: 'dic', hours: ['8:00', '10:00', '13:00'] },
      { label: 'Mar 15', month: 'dic', hours: ['9:00'] },
      { label: 'Mié 16', month: 'dic', hours: [] },
      { label: 'Jue 17', month: 'dic', hours: ['8:00', '9:00', '10:00', '14:00'] },
      { label: 'Vie 18', month: 'dic', hours: ['10:00', '12:00', '14:00', '16:00'] },
      { label: 'Sáb 19', month: 'dic', hours: ['8:00', '10:00'] },
    ],
  },
];

/** Duración de cada cita; las horas libres siempre empiezan en punto. */
export const APPOINTMENT_HOURS = 2;
export const REASON_MAX_LENGTH = 500;

export const RECAP_MOCK = {
  specialty: 'Cardiología', date: 'Lunes 7 de diciembre', time: '9:00 a 11:00',
  doctor: 'Dr. Andrés Reyes', fee: 'RD$ 3,000',
};
