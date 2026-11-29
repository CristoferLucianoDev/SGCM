import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { PasswordField } from '../../../shared/password-field/password-field';
import { AccountsApiService } from '../accounts-api.service';
import { AuthShell } from '../auth-shell/auth-shell';
import {
  confirmError, fieldError, fieldsMatch, NEW_PASSWORD_VALIDATORS, PASSWORD_HINT,
} from '../auth-form';

/** Destino del enlace del correo de recuperación: pide la contraseña nueva y la envía con el token. */
@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, LoadingButton, PasswordField],
  templateUrl: './reset-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordPage {
  private readonly accounts = inject(AccountsApiService);
  private readonly apiErrors = inject(ApiErrorService);

  /** Parámetro `token` de la URL. */
  readonly token = input<string | undefined>();

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly hasToken = computed(() => !!this.token());
  protected readonly form = new FormGroup(
    {
      password: new FormControl('', { nonNullable: true, validators: NEW_PASSWORD_VALIDATORS }),
      confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: fieldsMatch('password', 'confirm') },
  );
  protected readonly saving = signal(false);
  protected readonly done = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly fieldError = fieldError;
  protected readonly confirmError = confirmError;

  protected submit(): void {
    const token = this.token();
    this.errorMessage.set(null);
    if (!token) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.accounts.resetPassword(token, this.form.controls.password.value).subscribe({
      next: () => {
        this.saving.set(false);
        this.done.set(true);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(this.apiErrors.from(error).message);
      },
    });
  }
}
