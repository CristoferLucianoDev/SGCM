import { FieldPatterns } from '../../../shared/forms/place-error';

/** Errores de PUT /api/doctors/me/profile y el campo del formulario al que corresponde cada `code`. */
export const DOCTOR_PROFILE_FIELDS: FieldPatterns = [
  [/^Doctor\.PhoneNumber/, 'phoneNumber'],
  [/^Doctor\.(InvalidProvinceId|ProvinceNotFound)$/, 'provinceId'],
  [/^Doctor\.(InvalidMunicipalityId|MunicipalityNotFound|MunicipalityProvinceMismatch)$/, 'municipalityId'],
  [/^Doctor\.AddressLine/, 'addressLine'],
  [/^Doctor\.InvalidConsultationFee$/, 'consultationFee'],
  [/^Doctor\.InvalidYearsOfExperience$/, 'yearsOfExperience'],
  [/^Doctor\.Biography/, 'biography'],
];

/** Límites y mensajes de las reglas de forma del backend para los datos editables del perfil del médico. */
export const DOCTOR_PROFILE_RULES = {
  phoneMax: 20,
  addressMax: 250,
  biographyMax: 1000,
  maxFee: 99999999.99,
  phoneRequired: 'El teléfono del médico es obligatorio.',
  phoneTooLong: 'El teléfono no puede superar 20 caracteres.',
  provinceRequired: 'Elige la provincia.',
  municipalityRequired: 'Elige el municipio.',
  addressRequired: 'El domicilio del médico es obligatorio.',
  addressTooLong: 'El domicilio no puede superar 250 caracteres.',
  feeInvalid: 'La tarifa debe estar entre 0 y 99999999.99 y ser representable con hasta dos decimales.',
  yearsInvalid: 'Los años de experiencia no pueden ser negativos.',
  yearsNotInteger: 'Los años de experiencia deben ser un número entero.',
  biographyRequired: 'La biografía del médico es obligatoria.',
  biographyTooLong: 'La biografía no puede superar 1000 caracteres.',
} as const;

const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;

/**
 * Valida la tarifa escrita como el backend: de 0 a 99999999.99 y con hasta dos decimales.
 *
 * @returns El mensaje del backend, o `null` si es válida.
 */
export function feeProblem(value: string): string | null {
  const text = value.trim();
  const amount = Number(text);
  return TWO_DECIMALS.test(text) && amount <= DOCTOR_PROFILE_RULES.maxFee ? null : DOCTOR_PROFILE_RULES.feeInvalid;
}

/** Valida los años de experiencia escritos: un entero no negativo. */
export function yearsProblem(value: string): string | null {
  const text = value.trim();
  if (/^-\d/.test(text)) {
    return DOCTOR_PROFILE_RULES.yearsInvalid;
  }
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) ? null : DOCTOR_PROFILE_RULES.yearsNotInteger;
}
