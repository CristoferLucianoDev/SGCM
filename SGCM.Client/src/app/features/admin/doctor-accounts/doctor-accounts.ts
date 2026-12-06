import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ToastService } from '../../../core/ui/toast.service';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Segmented, SegmentedOption } from '../../../shared/segmented/segmented';
import { EMAIL_VALIDATORS, fieldError } from '../../acceso/auth-form';
import { DOCTOR_ACCOUNT_FIELDS } from '../admin-errors';
import { DoctorAccount } from '../admin.models';
import { DoctorAccountsApiService } from './doctor-accounts-api.service';

export type DoctorAccountMode = 'automatic' | 'manual';

const MODE_OPTIONS: readonly SegmentedOption<DoctorAccountMode>[] = [
  { value: 'automatic', label: 'Generar cuenta automática' },
  { value: 'manual', label: 'Generar cuenta manual' },
];

/** Alta de cuentas de médico: automática (siguiente número de la serie) o manual (con el correo indicado). */
@Component({
  selector: 'app-doctor-accounts',
  imports: [ReactiveFormsModule, Segmented, LoadingButton],
  templateUrl: './doctor-accounts.html',
  styleUrl: './doctor-accounts.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorAccountsPage {
  private readonly api = inject(DoctorAccountsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  protected readonly modeOptions = MODE_OPTIONS;
  protected readonly mode = signal<DoctorAccountMode>('automatic');
  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: EMAIL_VALIDATORS }),
  });
  private readonly email = this.form.controls.email;
  protected readonly saving = signal(false);
  /** Cuenta recién creada, con su contraseña. Se descarta al crear otra o al cambiar de modalidad. */
  protected readonly created = signal<DoctorAccount | null>(null);

  private readonly errors = new ServerErrors(DOCTOR_ACCOUNT_FIELDS);
  protected readonly topError = this.errors.topError;

  constructor() {
    this.email.valueChanges.subscribe(() => this.errors.clearField('email'));
  }

  protected emailError(): string | null {
    return this.errors.forField('email') ?? fieldError(this.email);
  }

  protected chooseMode(mode: DoctorAccountMode): void {
    if (mode === this.mode()) {
      return;
    }
    this.mode.set(mode);
    this.reset();
  }

  protected async submit(): Promise<void> {
    this.errors.clear();
    if (this.mode() === 'manual' && this.email.invalid) {
      this.email.markAsTouched();
      return;
    }

    const request: Observable<DoctorAccount> =
      this.mode() === 'automatic' ? this.api.createAutomatic() : this.api.createManual(this.email.value);

    let account: DoctorAccount;
    try {
      const result = await runGuarded(this.saving, request);
      if (result === BUSY) {
        return;
      }
      account = result;
    } catch (error: unknown) {
      const apiError = this.apiErrors.from(error);
      // En modo automático no hay campo de correo: sin código el error se muestra en el aviso superior.
      this.errors.show(this.mode() === 'automatic' ? { ...apiError, code: null } : apiError);
      return;
    }

    this.created.set(account);
    this.email.reset('');
    this.toasts.show('success', 'Cuenta de médico creada', `${account.email} ya puede iniciar sesión.`);
  }

  /** Descarta la cuenta mostrada para crear otra. */
  protected reset(): void {
    this.created.set(null);
    this.email.reset('');
    this.errors.clear();
  }

  protected async copy(value: string, what: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.toasts.show('info', 'Copiado', `${what} copiado al portapapeles.`);
    } catch {
      this.toasts.show('error', 'No se pudo copiar', 'Selecciona el texto y cópialo manualmente.');
    }
  }
}
