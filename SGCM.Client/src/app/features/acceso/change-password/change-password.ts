import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';

/**
 * Cambio de contraseña con sesión iniciada (paciente y médico). Todavía no se conecta a
 * POST /api/auth/change-password: el formulario conserva el diseño del prototipo.
 */
@Component({
  selector: 'app-change-password',
  templateUrl: './change-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordPage {
  private readonly toasts = inject(ToastService);

  protected submit(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Contraseña actualizada', 'Cerramos tu sesión en los demás dispositivos.');
  }
}
