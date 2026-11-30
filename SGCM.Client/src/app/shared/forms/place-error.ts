import { ApiError } from '../../core/http/api-error.service';

/** Patrones de `code` de la API y el campo del formulario al que corresponden. */
export type FieldPatterns = readonly (readonly [pattern: RegExp, field: string])[];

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
  const code = error.code;
  const field = code === null ? null : (patterns.find(([pattern]) => pattern.test(code))?.[1] ?? null);
  return { field, message: error.message };
}
