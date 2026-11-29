import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { PresetConfirmService } from '../../../shared/mock/preset-confirm.service';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import {
  ADDABLE_SPECIALTIES, DOCTOR_MUNICIPALITIES, DOCTOR_PROFILE, DOCTOR_PROVINCES, OWN_SPECIALTIES, PUBLIC_CARD,
} from './profile.mock';

/** Perfil del médico: datos editables, especialidades y vista previa de cómo lo ven los pacientes. */
@Component({
  selector: 'app-doctor-profile',
  imports: [RouterLink, SkeletonRows],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorProfilePage {
  private readonly toasts = inject(ToastService);
  private readonly presets = inject(PresetConfirmService);

  protected readonly profile = DOCTOR_PROFILE;
  protected readonly provinces = DOCTOR_PROVINCES;
  protected readonly municipalities = DOCTOR_MUNICIPALITIES;
  protected readonly ownSpecialties = OWN_SPECIALTIES;
  protected readonly addable = ADDABLE_SPECIALTIES;
  protected readonly card = PUBLIC_CARD;
  protected readonly loading = signal(false);

  protected save(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Cambios guardados', 'Tu perfil está actualizado.');
  }

  protected removeSpecialty(name: string): void {
    void this.presets.run('remove-specialty', name);
  }

  protected addSpecialty(): void {
    this.toasts.show('success', 'Especialidad agregada', 'Ya apareces en las búsquedas de esa especialidad.');
  }
}
