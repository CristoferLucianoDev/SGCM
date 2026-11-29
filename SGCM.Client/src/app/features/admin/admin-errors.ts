import { ApiError } from '../../core/http/api-error.service';

/** Patrones de `code` de la API y el campo del formulario al que corresponden. */
export type FieldPatterns = readonly (readonly [pattern: RegExp, field: string])[];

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

/** Dónde se muestra un error de la API: en un campo si el `code` lo identifica y, si no, arriba del formulario. */
export interface FormErrorPlacement {
  readonly field: string | null;
  readonly message: string;
}

/**
 * @returns El campo del formulario al que corresponde el error según su `code`, o `null` si hay
 * que mostrarlo arriba del formulario. Los patrones deben seguir los códigos del backend.
 */
export function placeError(error: ApiError, patterns: FieldPatterns): FormErrorPlacement {
  const field = error.code === null ? null : (patterns.find(([pattern]) => pattern.test(error.code ?? ''))?.[1] ?? null);
  return { field, message: error.message };
}
