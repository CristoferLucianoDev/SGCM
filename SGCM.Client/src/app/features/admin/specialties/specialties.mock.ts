export interface SpecialtyItem {
  readonly name: string;
  readonly description: string;
  readonly active: boolean;
}

/** Catálogo de especialidades de ejemplo; se reemplaza por GET /api/specialties. */
export const SPECIALTIES_MOCK: readonly SpecialtyItem[] = [
  { name: 'Cardiología', description: 'Enfermedades del corazón y del sistema circulatorio', active: true },
  { name: 'Dermatología', description: 'Piel, cabello y uñas', active: true },
  { name: 'Endocrinología', description: 'Glándulas y hormonas', active: true },
  { name: 'Medicina interna', description: 'Atención integral del adulto', active: true },
  { name: 'Neumología', description: 'Pulmones y vías respiratorias', active: false },
];
