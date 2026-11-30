import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { IconInput } from '../../../shared/icon-input/icon-input';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { AccountsApiService } from '../accounts-api.service';
import { AuthShell } from '../auth-shell/auth-shell';
import { EMAIL_VALIDATORS, fieldError } from '../auth-form';

const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR_FROM = 500;

/**
 * Solicitud del enlace para restablecer la contraseña. Siempre responde lo mismo, exista o no el
 * correo, para que la pantalla no sirva para descubrir qué cuentas están registradas.
 */
@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, IconInput, LoadingButton],
  templateUrl: './forgot-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPage {
  private readonly accounts = inject(AccountsApiService);
  private readonly apiErrors = inject(ApiErrorService);

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: EMAIL_VALIDATORS }),
  });
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly fieldError = fieldError;

  protected submit(): void {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.sending.set(true);
    this.accounts.forgotPassword(this.form.controls.email.value.trim()).subscribe({
      next: () => this.finish(),
      error: (error: unknown) => {
        const apiError = this.apiErrors.from(error);
        const isTransient = apiError.status === TOO_MANY_REQUESTS || apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM;
        if (isTransient) {
          this.sending.set(false);
          this.errorMessage.set(apiError.message);
          return;
        }
        this.finish();
      },
    });
  }

  private finish(): void {
    this.sending.set(false);
    this.sent.set(true);
  }
}
