import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/** Mismos límites que la regla de contraseñas del backend (Password.MinLength y MaxLength). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_HINT = 'Al menos 8 caracteres.';

/**
 * Valida la política de contraseñas del backend (`Password`): solo longitud, entre 8 y 128 caracteres,
 * sin recortar espacios. La mayúscula y el número que antes pedía el formulario no son una regla del backend.
 */
export const passwordRules: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  // Vacía también es demasiado corta, igual que en el backend (`PasswordTooShort`).
  return ((control.value as string | null) ?? '').length >= PASSWORD_MIN_LENGTH ? null : { passwordRules: true };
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

export const NEW_PASSWORD_VALIDATORS: ValidatorFn[] = [passwordRules, passwordMaxLength];

const MESSAGES: Readonly<Record<string, string>> = {
  required: 'Este campo es obligatorio.',
  email: 'Escribe un correo válido.',
  maxlength: 'El texto es demasiado largo.',
  passwordMax: `La contraseña no puede superar ${PASSWORD_MAX_LENGTH} caracteres.`,
  passwordRules: `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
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
  const backendMessage: unknown = control.errors?.['backend'];
  if (typeof backendMessage === 'string') {
    return backendMessage;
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

const isBlank = (value: unknown): boolean => typeof value !== 'string' || value.trim() === '';

/** Obligatorio, con el mensaje que da el backend para ese dato. */
export function backendRequired(message: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => (isBlank(control.value) ? { backend: message } : null);
}

/** Longitud máxima, con el mensaje que da el backend para ese dato. */
export function backendMaxLength(max: number, message: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    typeof control.value === 'string' && control.value.length > max ? { backend: message } : null;
}
