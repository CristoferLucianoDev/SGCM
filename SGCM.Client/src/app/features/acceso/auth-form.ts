import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/** Mismos límites que la regla de contraseñas del backend (Password.MinLength y MaxLength). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_HINT = 'Al menos 8 caracteres, una mayúscula y un número.';

const UPPERCASE = /\p{Lu}/u;
const DIGIT = /\d/;

/** Valida la regla que el formulario le promete al usuario: 8 caracteres, una mayúscula y un número. */
export const passwordRules: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null;
  }
  const valid = value.length >= PASSWORD_MIN_LENGTH && UPPERCASE.test(value) && DIGIT.test(value);
  return valid ? null : { passwordRules: true };
};

/** Error de grupo cuando el campo y su confirmación no coinciden. */
export function fieldsMatch(field: string, confirmField: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null =>
    group.get(field)?.value === group.get(confirmField)?.value ? null : { mismatch: true };
}

export const EMAIL_VALIDATORS: ValidatorFn[] = [
  Validators.required, Validators.email, Validators.maxLength(EMAIL_MAX_LENGTH),
];
/** Longitud máxima de la contraseña, con el mismo límite que `Password.MaxLength` del backend. */
export const passwordMaxLength: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  ((control.value as string | null) ?? '').length > PASSWORD_MAX_LENGTH ? { passwordMax: true } : null;

export const NEW_PASSWORD_VALIDATORS: ValidatorFn[] = [Validators.required, passwordRules, passwordMaxLength];

const MESSAGES: Readonly<Record<string, string>> = {
  required: 'Este campo es obligatorio.',
  email: 'Escribe un correo válido.',
  maxlength: 'El texto es demasiado largo.',
  passwordMax: `La contraseña no puede superar ${PASSWORD_MAX_LENGTH} caracteres.`,
  passwordRules: 'Usa al menos 8 caracteres, una mayúscula y un número.',
  mismatch: 'Las contraseñas no coinciden.',
};

/**
 * Mensaje del primer error del campo, solo cuando el usuario ya lo tocó o intentó enviar.
 *
 * @returns El texto en español, o `null` si el campo es válido o todavía no se tocó.
 */
export function fieldError(control: AbstractControl): string | null {
  if (!control.invalid || !(control.touched || control.dirty)) {
    return null;
  }
  const key = Object.keys(control.errors ?? {})[0];
  return MESSAGES[key] ?? 'El valor no es válido.';
}

/** Mensaje bajo la confirmación: obligatorio si está vacía, o que no coincide con el campo original. */
export function confirmError(group: AbstractControl, confirmField: string): string | null {
  const confirm = group.get(confirmField);
  if (confirm === null) {
    return null;
  }
  const own = fieldError(confirm);
  if (own !== null) {
    return own;
  }
  return group.hasError('mismatch') && confirm.touched ? MESSAGES['mismatch'] : null;
}
