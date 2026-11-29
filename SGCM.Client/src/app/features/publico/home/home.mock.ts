export interface DoctorSummary {
  readonly initials: string;
  readonly name: string;
  readonly specialties: string;
  readonly place: string;
  readonly experience: string;
  readonly bio: string;
  readonly fee: string;
}

/** Médicos de ejemplo del buscador público; se reemplazan por el resultado de GET /api/doctors. */
export const DOCTORS_MOCK: readonly DoctorSummary[] = [
  {
    initials: 'LM', name: 'Dra. Laura Méndez', specialties: 'Cardiología, Medicina interna',
    place: 'Piantini, Santo Domingo de Guzmán', experience: '14 años de experiencia',
    bio: 'Cardióloga clínica con enfoque en hipertensión y prevención cardiovascular.', fee: 'RD$ 3,500',
  },
  {
    initials: 'AR', name: 'Dr. Andrés Reyes', specialties: 'Cardiología',
    place: 'Naco, Santo Domingo de Guzmán', experience: '9 años de experiencia',
    bio: 'Ecocardiografía y seguimiento de pacientes con arritmias.', fee: 'RD$ 3,000',
  },
  {
    initials: 'PG', name: 'Dra. Patricia Guzmán', specialties: 'Cardiología',
    place: 'Gazcue, Santo Domingo de Guzmán', experience: '21 años de experiencia',
    bio: 'Evaluación preoperatoria y control de insuficiencia cardiaca.', fee: 'RD$ 4,200',
  },
];

export const SEARCH_SPECIALTIES: readonly string[] = [
  'Todas las especialidades', 'Cardiología', 'Dermatología', 'Endocrinología', 'Medicina interna',
];
export const SEARCH_PROVINCES: readonly string[] = ['Cualquiera', 'Distrito Nacional', 'Santiago'];
export const SEARCH_MUNICIPALITIES: readonly string[] = ['Cualquiera', 'Santo Domingo de Guzmán'];

export const HOW_IT_WORKS: readonly { readonly title: string; readonly text: string }[] = [
  { title: 'Crea tu cuenta', text: 'Regístrate con tu correo, confírmalo y completa tu perfil con tus datos y tu seguro médico.' },
  { title: 'Elige especialidad y horario', text: 'Escoge un médico o deja que el sistema te asigne uno disponible. Las citas duran 2 horas.' },
  { title: 'Espera la confirmación', text: 'El médico tiene 48 horas para responder. Te avisamos por correo cuando cambie el estado de tu cita.' },
];
