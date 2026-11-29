import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CHANGE_PASSWORD_API } from '../../../core/http/api-paths';
import { FieldPatterns } from '../../../shared/forms/place-error';

/** Errores de POST /api/auth/change-password y el campo al que corresponde cada `code`. */
export const CHANGE_PASSWORD_FIELDS: FieldPatterns = [
  [/^User\.CurrentPassword/, 'current'],
  [/^User\.(PasswordTooShort|PasswordTooLong|NewPasswordSameAsCurrent)$/, 'next'],
];

/** Cambio de contraseña de un usuario con sesión (paciente o médico). */
@Injectable({ providedIn: 'root' })
export class ChangePasswordApiService {
  private readonly http = inject(HttpClient);

  /** Cambia la contraseña; la API revoca las demás sesiones del usuario y conserva la actual. */
  change(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<void>(CHANGE_PASSWORD_API, { currentPassword, newPassword });
  }
}
