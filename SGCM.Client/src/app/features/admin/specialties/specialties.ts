import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { SPECIALTIES_MOCK } from './specialties.mock';

/** Administración del catálogo de especialidades. */
@Component({
  selector: 'app-specialties',
  imports: [SkeletonRows],
  templateUrl: './specialties.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpecialtiesPage {
  private readonly toasts = inject(ToastService);

  protected readonly items = SPECIALTIES_MOCK;
  protected readonly loading = signal(false);

  protected create(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Especialidad creada', 'Los médicos ya pueden agregarla a su perfil.');
  }
}
