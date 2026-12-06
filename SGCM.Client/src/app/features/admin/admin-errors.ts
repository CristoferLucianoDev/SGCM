import { FieldPatterns } from '../../shared/forms/place-error';

/** Errores de especialidades: los de nombre (incluido el 409 de nombre duplicado) y los de descripción. */
export const SPECIALTY_FIELDS: FieldPatterns = [
  [/^Specialty\.Name/, 'name'],
  [/^Specialty\.Description/, 'description'],
];

/** Errores de proveedores de seguros, incluido el 409 de nombre duplicado y el correo (`Common.InvalidEmail`). */
export const INSURER_FIELDS: FieldPatterns = [
  [/^InsuranceProvider\.Name/, 'name'],
  [/^InsuranceProvider\.ContactPhone/, 'contactPhone'],
  [/^Common\.InvalidEmail$/, 'contactEmail'],
  [/^InsuranceProvider\.Address/, 'address'],
  [/^InsuranceProvider\.Website/, 'website'],
];

/** Errores del alta manual de médico: el correo inválido (`Common.InvalidEmail`) y el correo ya registrado (409). */
export const DOCTOR_ACCOUNT_FIELDS: FieldPatterns = [
  [/^Common\.InvalidEmail$/, 'email'],
  [/^User\.EmailAlreadyInUse$/, 'email'],
];
