import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { CatalogApiService } from '../../../shared/catalogs/catalog-api.service';
import { listOf } from '../../../shared/catalogs/catalog.models';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { backendMaxLength, backendRequired, fieldError } from '../../acceso/auth-form';
import { PatientProfile, PatientProfileForm } from '../paciente.models';
import { PATIENT_PROFILE_FIELDS, PROFILE_RULES } from '../patient-profile-errors';
import { PatientProfileApiService } from '../patient-profile-api.service';

type ProfileField = 'phoneNumber' | 'address' | 'emergencyContactName' | 'emergencyContactPhone' | 'insuranceProviderId' | 'policyNumber';

/** Nombre y teléfono del contacto de emergencia van juntos o ninguno (regla del backend). */
function emergencyContactComplete(group: AbstractControl): ValidationErrors | null {
  const hasName = (group.get('emergencyContactName')?.value as string).trim() !== '';
  const hasPhone = (group.get('emergencyContactPhone')?.value as string).trim() !== '';
  return hasName === hasPhone ? null : { backend: PROFILE_RULES.incompleteEmergency };
}

/** Perfil del paciente. Nombre, apellido, fecha de nacimiento y correo son de solo lectura: la API no los edita. */
@Component({
  selector: 'app-patient-profile',
  imports: [ReactiveFormsModule, RouterLink, LoadingButton],
  templateUrl: './profile.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientProfilePage {
  private readonly api = inject(PatientProfileApiService);
  private readonly catalogs = inject(CatalogApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);

  protected readonly rules = PROFILE_RULES;
  protected readonly profileResource = rxResource({ stream: () => this.api.get() });
  private readonly kept = keepLastValue(this.profileResource, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tu perfil', this.apiErrors.from(error).message),
  );
  protected readonly profile = this.kept.data;
  protected readonly loading = this.kept.initialLoading;
  protected readonly loadError = computed(() => {
    const error = this.kept.blockingError();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly insurers = rxResource({ stream: () => this.catalogs.listInsuranceProviders() });
  /** Proveedores activos, más el actual del paciente aunque se haya desactivado, para no perderlo al guardar. */
  protected readonly insurerOptions = computed(() => {
    const options = [...listOf(this.insurers)];
    const current = this.profile()?.insuranceProvider;
    return current && !options.some((item) => item.id === current.id) ? [...options, current] : options;
  });

  protected readonly form = new FormGroup(
    {
      phoneNumber: new FormControl('', {
        nonNullable: true,
        validators: [backendRequired(PROFILE_RULES.phoneRequired), backendMaxLength(PROFILE_RULES.phoneMax, PROFILE_RULES.phoneTooLong)],
      }),
      address: new FormControl('', { nonNullable: true, validators: [backendMaxLength(PROFILE_RULES.addressMax, PROFILE_RULES.addressTooLong)] }),
      emergencyContactName: new FormControl('', {
        nonNullable: true,
        validators: [backendMaxLength(PROFILE_RULES.emergencyNameMax, PROFILE_RULES.emergencyNameTooLong)],
      }),
      emergencyContactPhone: new FormControl('', {
        nonNullable: true,
        validators: [backendMaxLength(PROFILE_RULES.emergencyPhoneMax, PROFILE_RULES.emergencyPhoneTooLong)],
      }),
      insuranceProviderId: new FormControl('', { nonNullable: true }),
      policyNumber: new FormControl({ value: '', disabled: true }, {
        nonNullable: true,
        validators: [backendRequired(PROFILE_RULES.policyRequired), backendMaxLength(PROFILE_RULES.policyMax, PROFILE_RULES.policyTooLong)],
      }),
    },
    { validators: emergencyContactComplete },
  );
  protected readonly saving = signal(false);
  protected readonly removing = signal(false);
  private readonly errors = new ServerErrors(PATIENT_PROFILE_FIELDS);
  protected readonly topError = this.errors.topError;
  protected readonly hasInsurer = signal(false);
  /** `true` hasta rellenar el formulario con la carga inicial y de nuevo después de cada guardado exitoso. */
  private fillOnNextLoad = true;

  constructor() {
    // Los datos reales de la API llenan el formulario solo en la carga inicial y después de un guardado
    // exitoso, nunca en una recarga mientras el usuario edita; nunca hay valores de ejemplo.
    effect(() => {
      const profile = this.profile();
      if (profile !== undefined && this.fillOnNextLoad) {
        this.fillOnNextLoad = false;
        untracked(() => this.fill(profile));
      }
    });

    this.form.controls.insuranceProviderId.valueChanges.subscribe((value) => this.syncPolicy(value));
    for (const [name, control] of Object.entries(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
  }

  protected err(name: ProfileField): string | null {
    const control = this.form.controls[name];
    // El error de contacto incompleto es del grupo: se muestra bajo el campo vacío del par.
    if (
      (name === 'emergencyContactName' || name === 'emergencyContactPhone') &&
      this.form.hasError('backend') &&
      control.touched &&
      (control.value as string).trim() === ''
    ) {
      return PROFILE_RULES.incompleteEmergency;
    }
    return this.errors.forField(name) ?? fieldError(control);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    const original = this.profile();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (original === undefined) {
      return;
    }

    const value = this.formValue();
    if (!this.api.hasChanges(original, value)) {
      this.toasts.show('info', 'Sin cambios', 'No modificaste ningún dato de tu perfil.');
      return;
    }

    try {
      if ((await runGuarded(this.saving, this.api.update(value))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show('success', 'Cambios guardados', 'Tu perfil está actualizado.');
    this.fillOnNextLoad = true;
    this.profileResource.reload();
  }

  /** Quita el seguro con confirmación; guarda de inmediato el resto de datos tal como están guardados. */
  protected async removeInsurance(): Promise<void> {
    const original = this.profile();
    if (original === undefined || this.removing()) {
      return;
    }

    const confirmed = await this.confirmService.confirm({
      icon: 'm-trash',
      title: '¿Quitar tu seguro?',
      text: 'Tu perfil quedará sin proveedor ni número de póliza.',
      confirmLabel: 'Quitar',
      loadingLabel: 'Quitando',
      action: async () => {
        try {
          await runGuarded(this.removing, this.api.update({ ...this.toForm(original), insuranceProviderId: null, policyNumber: '' }));
        } catch (error: unknown) {
          throw new Error(this.apiErrors.from(error).message);
        }
      },
    });
    if (confirmed) {
      this.toasts.show('success', 'Seguro quitado', 'Tu perfil ya no tiene proveedor de seguro.');
      this.fillOnNextLoad = true;
      this.profileResource.reload();
    }
  }

  private fill(profile: PatientProfile): void {
    this.form.setValue({
      phoneNumber: profile.phoneNumber,
      address: profile.address ?? '',
      emergencyContactName: profile.emergencyContactName ?? '',
      emergencyContactPhone: profile.emergencyContactPhone ?? '',
      insuranceProviderId: profile.insuranceProvider === null ? '' : String(profile.insuranceProvider.id),
      policyNumber: profile.policyNumber ?? '',
    });
    this.syncPolicy(this.form.controls.insuranceProviderId.value);
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  /** La póliza solo se pide (y se envía) si hay proveedor. */
  private syncPolicy(insurerId: string): void {
    const policy = this.form.controls.policyNumber;
    this.hasInsurer.set(insurerId !== '');
    if (insurerId === '') {
      policy.reset('');
      policy.disable({ emitEvent: false });
    } else {
      policy.enable({ emitEvent: false });
    }
  }

  private formValue(): PatientProfileForm {
    const value = this.form.getRawValue();
    return { ...value, insuranceProviderId: value.insuranceProviderId === '' ? null : Number(value.insuranceProviderId) };
  }

  private toForm(profile: PatientProfile): PatientProfileForm {
    return {
      phoneNumber: profile.phoneNumber,
      address: profile.address ?? '',
      emergencyContactName: profile.emergencyContactName ?? '',
      emergencyContactPhone: profile.emergencyContactPhone ?? '',
      insuranceProviderId: profile.insuranceProvider?.id ?? null,
      policyNumber: profile.policyNumber ?? '',
    };
  }
}
