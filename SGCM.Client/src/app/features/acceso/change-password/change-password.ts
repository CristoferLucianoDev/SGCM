import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ToastService } from '../../../core/ui/toast.service';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { PasswordField } from '../../../shared/password-field/password-field';
import {
  backendRequired, fieldError, fieldsMatch, NEW_PASSWORD_VALIDATORS, PASSWORD_HINT,
} from '../auth-form';
import { CHANGE_PASSWORD_FIELDS, ChangePasswordApiService } from './change-password-api.service';

const CURRENT_REQUIRED_MESSAGE = 'La contraseña actual es obligatoria.';
const MISMATCH_MESSAGE = 'Las contraseñas no coinciden.';

/** Cambio de contraseña con sesión iniciada (paciente y médico). */
@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule, PasswordField, LoadingButton],
  templateUrl: './change-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordPage {
  private readonly api = inject(ChangePasswordApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly form = new FormGroup(
    {
      current: new FormControl('', { nonNullable: true, validators: [backendRequired(CURRENT_REQUIRED_MESSAGE)] }),
      next: new FormControl('', { nonNullable: true, validators: NEW_PASSWORD_VALIDATORS }),
      confirm: new FormControl('', { nonNullable: true }),
    },
    { validators: fieldsMatch('next', 'confirm') },
  );
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(CHANGE_PASSWORD_FIELDS);
  protected readonly topError = this.errors.topError;

  constructor() {
    for (const [name, control] of Object.entries(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
  }

  protected err(name: 'current' | 'next' | 'confirm'): string | null {
    const control = this.form.controls[name];
    if (name === 'confirm') {
      return this.form.hasError('mismatch') && control.touched ? MISMATCH_MESSAGE : null;
    }
    return this.errors.forField(name) ?? fieldError(control);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { current, next } = this.form.getRawValue();
    try {
      if ((await runGuarded(this.saving, this.api.change(current, next))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show('success', 'Contraseña actualizada', 'Cerramos tu sesión en los demás dispositivos.');
    this.form.reset();
  }
}
