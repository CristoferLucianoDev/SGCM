export const NO_INSURANCE = 'Sin seguro';
export const PATIENT_INSURERS: readonly string[] = [NO_INSURANCE, 'ARS Humano', 'ARS Universal', 'SeNaSa'];

/** Perfil de ejemplo; se reemplaza por GET /api/patients/me. */
export const PATIENT_PROFILE = {
  firstName: 'María',
  lastName: 'Rodríguez',
  birthDate: '1988-04-17',
  phone: '809-555-0142',
  address: 'Calle José Brea Peña 12, Evaristo Morales',
  emergencyName: 'José Rodríguez',
  emergencyPhone: '829-555-0190',
  insurer: 'ARS Humano',
  policy: '30-118452',
};
