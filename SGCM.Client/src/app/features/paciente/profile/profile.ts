import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { PresetConfirmService } from '../../../shared/mock/preset-confirm.service';
import { NO_INSURANCE, PATIENT_INSURERS, PATIENT_PROFILE } from './profile.mock';

/** Perfil del paciente. Los datos de identidad no se editan; el resto usa datos de ejemplo. */
@Component({
  selector: 'app-patient-profile',
  imports: [RouterLink],
  templateUrl: './profile.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientProfilePage {
  private readonly toasts = inject(ToastService);
  private readonly presets = inject(PresetConfirmService);

  protected readonly profile = PATIENT_PROFILE;
  protected readonly insurers = PATIENT_INSURERS;
  protected readonly insurer = signal(PATIENT_PROFILE.insurer);
  protected readonly hasInsurer = computed(() => this.insurer() !== NO_INSURANCE);

  protected onInsurerChange(event: Event): void {
    this.insurer.set((event.target as HTMLSelectElement).value);
  }

  protected save(event: Event): void {
    event.preventDefault();
    this.toasts.show('success', 'Cambios guardados', 'Tu perfil está actualizado.');
  }

  protected async removeInsurance(): Promise<void> {
    if (await this.presets.run('remove-insurance')) {
      this.insurer.set(NO_INSURANCE);
    }
  }
}
