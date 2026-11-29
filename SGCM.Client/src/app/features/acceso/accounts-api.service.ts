import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ACCOUNTS_API } from '../../core/http/api-paths';

/** Endpoints anónimos de cuentas: registro, confirmación de correo y recuperación de contraseña. */
@Injectable({ providedIn: 'root' })
export class AccountsApiService {
  private readonly http = inject(HttpClient);

  /** Crea la cuenta de paciente; responde 202 y envía el correo de confirmación. */
  register(email: string, password: string): Observable<void> {
    return this.http.post<void>(ACCOUNTS_API.register, { email, password });
  }

  /** Reenvía el correo de confirmación; el backend responde 409 si aún no pasó la espera mínima. */
  resendConfirmation(email: string): Observable<void> {
    return this.http.post<void>(ACCOUNTS_API.resendConfirmation, { email });
  }

  /** Confirma el correo con el token del enlace. Es POST para que los escáneres de enlaces no lo consuman. */
  confirmEmail(token: string): Observable<void> {
    return this.http.post<void>(ACCOUNTS_API.confirmEmail, { token });
  }

  /** Solicita el enlace para restablecer la contraseña. */
  forgotPassword(email: string): Observable<void> {
    return this.http.post<void>(ACCOUNTS_API.forgotPassword, { email });
  }

  /** Establece la contraseña nueva con el token del enlace. */
  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http.post<void>(ACCOUNTS_API.resetPassword, { token, newPassword });
  }
}
