import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ToastService } from '../../../core/ui/toast.service';
import { fieldError, passwordMaxLength } from '../auth-form';
import { PasswordField } from '../../../shared/password-field/password-field';

/**
 * Cambio de contraseña con sesión iniciada (paciente y médico). Todavía no se conecta a
 * POST /api/auth/change-password: el formulario conserva el diseño del prototipo.
 */
@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule, PasswordField],
  templateUrl: './change-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordPage {
  private readonly toasts = inject(ToastService);

  protected readonly current = new FormControl('', { nonNullable: true });
  protected readonly next = new FormControl('', { nonNullable: true, validators: [passwordMaxLength] });
  protected readonly confirm = new FormControl('', { nonNullable: true });

  protected readonly fieldError = fieldError;

  protected submit(event: Event): void {
    event.preventDefault();
    this.next.markAsTouched();
    if (this.next.invalid) {
      return;
    }
    this.toasts.show('success', 'Contraseña actualizada', 'Cerramos tu sesión en los demás dispositivos.');
  }
}
