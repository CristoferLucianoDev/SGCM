/** Perfil de ejemplo del médico; se reemplaza por GET /api/doctors/me/profile. */
export const DOCTOR_PROFILE = {
  firstName: 'Laura',
  lastName: 'Méndez',
  license: 'EXQ-20418',
  phone: '809-555-0101',
  province: 'Distrito Nacional',
  address: 'Av. Abraham Lincoln 1003, Piantini',
  fee: 3500,
  experience: 14,
  bio: 'Cardióloga clínica con enfoque en hipertensión y prevención cardiovascular. Atiende adultos y adultos mayores.',
};

export const DOCTOR_PROVINCES: readonly string[] = ['Distrito Nacional', 'Santo Domingo', 'Santiago'];
export const DOCTOR_MUNICIPALITIES: readonly string[] = ['Santo Domingo de Guzmán'];
export const OWN_SPECIALTIES: readonly string[] = ['Cardiología', 'Medicina interna'];
export const ADDABLE_SPECIALTIES: readonly string[] = ['Dermatología', 'Endocrinología'];

export const PUBLIC_CARD = {
  initials: 'LM',
  name: 'Dra. Laura Méndez',
  summary: 'Cardiología, Medicina interna. Piantini, Distrito Nacional. 14 años de experiencia. RD$ 3,500.',
};
