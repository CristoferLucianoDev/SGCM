import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { PendingStep } from '../../../core/auth/session.models';
import { Brand } from '../../../shared/brand/brand';
import { PresetConfirmService } from '../../../shared/mock/preset-confirm.service';
import {
  DOCTOR_PROFILE_MOCK, INSURERS, MUNICIPALITIES, NO_INSURANCE, ONBOARDING, PATIENT_PROFILE_MOCK, PROVINCES,
  SPECIALTIES,
} from './first-access.mock';

/**
 * Asistente de primer acceso. Qué formulario se muestra lo decide el paso pendiente de la sesión.
 * Los formularios todavía usan datos de ejemplo: no envían nada a la API.
 */
@Component({
  selector: 'app-first-access',
  imports: [Brand],
  templateUrl: './first-access.html',
  styleUrl: './first-access.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirstAccessPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly presets = inject(PresetConfirmService);

  /** Paso que se está mostrando; avanza localmente de cambiar contraseña a perfil profesional. */
  private readonly shownStep = signal<PendingStep | null>(null);

  protected readonly step = computed<PendingStep>(
    () => this.shownStep() ?? this.auth.pendingStep() ?? 'patient_profile',
  );
  protected readonly config = computed(() => ONBOARDING[this.step()]);
  protected readonly insurer = signal(NO_INSURANCE);
  protected readonly hasInsurer = computed(() => this.insurer() !== NO_INSURANCE);
  protected readonly loggingOut = signal(false);

  protected readonly patient = PATIENT_PROFILE_MOCK;
  protected readonly doctor = DOCTOR_PROFILE_MOCK;
  protected readonly insurers = INSURERS;
  protected readonly provinces = PROVINCES;
  protected readonly municipalities = MUNICIPALITIES;
  protected readonly specialties = SPECIALTIES;
  protected readonly today = localIsoDate();

  protected continueToProfile(): void {
    this.shownStep.set('doctor_profile');
  }

  protected async saveProfile(kind: 'patient' | 'doctor'): Promise<void> {
    await this.presets.run(kind === 'patient' ? 'identity-patient' : 'identity-doctor');
  }

  protected onInsurerChange(event: Event): void {
    this.insurer.set((event.target as HTMLSelectElement).value);
  }

  protected logout(): void {
    this.loggingOut.set(true);
    this.auth.logout().subscribe(() => {
      this.loggingOut.set(false);
      void this.router.navigateByUrl('/login');
    });
  }
}

/** Fecha local AAAA-MM-DD; `toISOString` daría la de UTC, que de noche ya es la del día siguiente. */
function localIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
