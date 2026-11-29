import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { INSURERS_MOCK } from './insurers.mock';

/** Administración de proveedores de seguro médico. */
@Component({
  selector: 'app-insurers',
  imports: [SkeletonTable],
  templateUrl: './insurers.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsurersPage {
  private readonly toasts = inject(ToastService);

  protected readonly items = INSURERS_MOCK;
  protected readonly loading = signal(false);

  protected register(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Proveedor registrado', 'Los pacientes ya pueden elegirlo en su perfil.');
  }
}
