import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { PATHS_BY_ROLE } from '../../../core/auth/role-routes';
import { SessionResponse } from '../../../core/auth/session.models';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { CatalogApiService } from '../../../shared/catalogs/catalog-api.service';
import { listOf } from '../../../shared/catalogs/catalog.models';
import { parseId } from '../../../shared/format/format';
import { Brand } from '../../../shared/brand/brand';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { PasswordField } from '../../../shared/password-field/password-field';
import { fieldError, fieldsMatch, NEW_PASSWORD_VALIDATORS, PASSWORD_HINT } from '../auth-form';
import { fieldForErrorCode } from './first-access-errors';
import { FirstAccessApiService } from './first-access-api.service';
import { ONBOARDING } from './onboarding.config';

const HOME_URL = '/inicio';
const NAME_MAX = 100;
const LICENSE_MAX = 50;
const DOCTOR_ADDRESS_MAX = 250;
const BIO_MAX = 1000;
const EMERGENCY_INCOMPLETE_MESSAGE = 'Completa el nombre y el teléfono del contacto de emergencia, o deja ambos vacíos.';

const required = (maxLength?: number) =>
  new FormControl('', {
    nonNullable: true,
    validators: maxLength === undefined ? [Validators.required] : [Validators.required, Validators.maxLength(maxLength)],
  });
const optional = () => new FormControl('', { nonNullable: true });

/** Nombre y teléfono del contacto de emergencia van juntos o ninguno (regla del backend). */
function emergencyContactComplete(group: AbstractControl): ValidationErrors | null {
  const name = group.get('emergencyName')?.value as string;
  const phone = group.get('emergencyPhone')?.value as string;
  const hasName = name.trim() !== '';
  const hasPhone = phone.trim() !== '';
  return hasName === hasPhone ? null : { incompleteEmergency: true };
}

/**
 * Asistente de primer acceso. Qué formulario se muestra lo decide siempre el `pending_step` del
 * access token vigente: cada respuesta de la API trae una sesión nueva y con ella cambia el paso.
 */
@Component({
  selector: 'app-first-access',
  imports: [Brand, ReactiveFormsModule, LoadingButton, PasswordField],
  templateUrl: './first-access.html',
  styleUrl: './first-access.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirstAccessPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly api = inject(FirstAccessApiService);
  private readonly catalogs = inject(CatalogApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly step = this.auth.pendingStep;
  protected readonly config = computed(() => {
    const step = this.step();
    return step === null ? null : ONBOARDING[step];
  });

  protected readonly patientForm = new FormGroup(
    {
      firstName: required(NAME_MAX),
      lastName: required(NAME_MAX),
      birthDate: required(),
      phone: required(),
      address: optional(),
      emergencyName: optional(),
      emergencyPhone: optional(),
      insurerId: optional(),
      policyNumber: new FormControl({ value: '', disabled: true }, { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: emergencyContactComplete },
  );
  protected readonly passwordForm = new FormGroup(
    {
      newPassword: new FormControl('', { nonNullable: true, validators: NEW_PASSWORD_VALIDATORS }),
      confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: fieldsMatch('newPassword', 'confirm') },
  );
  protected readonly doctorForm = new FormGroup({
    firstName: required(NAME_MAX),
    lastName: required(NAME_MAX),
    license: required(LICENSE_MAX),
    phone: required(),
    provinceId: required(),
    municipalityId: new FormControl({ value: '', disabled: true }, { nonNullable: true, validators: [Validators.required] }),
    address: required(DOCTOR_ADDRESS_MAX),
    fee: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    years: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d+$/)] }),
    bio: required(BIO_MAX),
    specialtyIds: new FormControl<number[]>([], { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly today = localIsoDate();
  protected readonly saving = signal(false);
  protected readonly loggingOut = signal(false);
  protected readonly topError = signal<string | null>(null);
  /** Errores de validación de la API por campo; se limpian al editar ese campo. */
  protected readonly serverErrors = signal<Readonly<Record<string, string>>>({});
  protected readonly provinceId = signal<number | null>(null);

  /** Los catálogos se piden solo cuando el paso los necesita. */
  protected readonly insurers = rxResource({
    params: () => (this.step() === 'patient_profile' ? true : undefined),
    stream: () => this.catalogs.listInsuranceProviders(),
  });
  protected readonly specialties = rxResource({
    params: () => (this.step() === 'doctor_profile' ? true : undefined),
    stream: () => this.catalogs.listSpecialties(),
  });
  protected readonly provinces = rxResource({
    params: () => (this.step() === 'doctor_profile' ? true : undefined),
    stream: () => this.catalogs.listProvinces(),
  });
  protected readonly municipalities = rxResource({
    params: () => this.provinceId() ?? undefined,
    stream: ({ params }) => this.catalogs.listMunicipalities(params),
  });

  protected readonly insurerOptions = computed(() => listOf(this.insurers));
  protected readonly specialtyOptions = computed(() => listOf(this.specialties));
  protected readonly provinceOptions = computed(() => listOf(this.provinces));
  protected readonly municipalityOptions = computed(() => listOf(this.municipalities));

  constructor() {
    // Sin paso pendiente no hay nada que completar: con sesión se va al inicio y sin ella, al login.
    effect(() => {
      if (this.step() === null) {
        // Solo `step` dispara el efecto: el resto se lee sin seguirlo para no navegar dos veces.
        untracked(() => void this.router.navigateByUrl(this.auth.isAuthenticated() ? this.destinationAfterCompletion() : '/login'));
      }
    });

    const policy = this.patientForm.controls.policyNumber;
    // El número de póliza solo se pide (y se envía) si se eligió un proveedor.
    this.patientForm.controls.insurerId.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      if (value === '') {
        policy.reset('');
        policy.disable();
      } else {
        policy.enable();
      }
    });

    const forms: readonly FormGroup[] = [this.patientForm, this.passwordForm, this.doctorForm];
    for (const form of forms) {
      for (const [name, control] of Object.entries(form.controls)) {
        control.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.clearServerError(name));
      }
    }
  }

  protected err(form: FormGroup, name: string): string | null {
    const server = this.serverErrors()[name];
    if (server !== undefined) {
      return server;
    }
    const control = form.get(name);
    if (control === null) {
      return null;
    }
    const isEmergency = name === 'emergencyName' || name === 'emergencyPhone';
    if (isEmergency && form.hasError('incompleteEmergency') && control.touched && (control.value as string).trim() === '') {
      return EMERGENCY_INCOMPLETE_MESSAGE;
    }
    if (name === 'confirm' && form.hasError('mismatch') && control.touched && control.valid) {
      return 'Las contraseñas no coinciden.';
    }
    return fieldError(control);
  }

  protected onProvinceChange(event: Event): void {
    const province = parseId((event.target as HTMLSelectElement).value);
    const municipality = this.doctorForm.controls.municipalityId;
    this.provinceId.set(province);
    municipality.reset('');
    if (province === null) {
      municipality.disable();
    } else {
      municipality.enable();
    }
  }

  protected isSpecialtySelected(id: number): boolean {
    return this.doctorForm.controls.specialtyIds.value.includes(id);
  }

  protected toggleSpecialty(id: number): void {
    const control = this.doctorForm.controls.specialtyIds;
    control.setValue(this.isSpecialtySelected(id) ? control.value.filter((item) => item !== id) : [...control.value, id]);
    control.markAsTouched();
  }

  protected savePatient(): void {
    if (this.invalid(this.patientForm)) {
      return;
    }
    const value = this.patientForm.getRawValue();
    this.submit(
      this.api.completePatientProfile({
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        birthDate: value.birthDate,
        phoneNumber: value.phone.trim(),
        address: blankToNull(value.address),
        emergencyContactName: blankToNull(value.emergencyName),
        emergencyContactPhone: blankToNull(value.emergencyPhone),
        insuranceProviderId: parseId(value.insurerId),
        policyNumber: parseId(value.insurerId) === null ? null : blankToNull(value.policyNumber),
      }),
    );
  }

  protected savePassword(): void {
    if (this.invalid(this.passwordForm)) {
      return;
    }
    this.submit(this.api.changeTemporaryPassword(this.passwordForm.controls.newPassword.value));
  }

  protected saveDoctor(): void {
    if (this.invalid(this.doctorForm)) {
      return;
    }
    const value = this.doctorForm.getRawValue();
    this.submit(
      this.api.completeDoctorProfile({
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        licenseNumber: value.license.trim(),
        phoneNumber: value.phone.trim(),
        provinceId: Number(value.provinceId),
        municipalityId: Number(value.municipalityId),
        addressLine: value.address.trim(),
        consultationFee: Number(value.fee),
        yearsOfExperience: Number(value.years),
        biography: value.bio.trim(),
        specialtyIds: value.specialtyIds,
      }),
    );
  }

  protected logout(): void {
    this.loggingOut.set(true);
    this.auth.logout().subscribe(() => {
      this.loggingOut.set(false);
      void this.router.navigateByUrl('/login');
    });
  }

  /**
   * La URL que el usuario pidió antes de iniciar sesión, con sus query params, si es una ruta que
   * existe para su rol; si no, el inicio. La URL guardada se usa una sola vez.
   */
  private destinationAfterCompletion(): string {
    const saved = this.auth.takeRedirectUrl();
    const role = this.auth.role();
    if (saved === null || role === null || !saved.startsWith('/') || saved.startsWith('//')) {
      return HOME_URL;
    }
    const firstSegment = this.router.parseUrl(saved).root.children['primary']?.segments[0]?.path;
    return firstSegment !== undefined && PATHS_BY_ROLE[role].has(firstSegment) ? saved : HOME_URL;
  }

  private invalid(form: FormGroup): boolean {
    this.topError.set(null);
    this.serverErrors.set({});
    if (form.invalid) {
      form.markAllAsTouched();
      return true;
    }
    return false;
  }

  /** Envía el paso; la respuesta ya actualizó la sesión, así que el paso que sigue sale del token. */
  private submit(request: Observable<SessionResponse>): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        // Con el paso siguiente pendiente, el formulario de contraseña no debe conservar lo escrito.
        this.passwordForm.reset();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.showError(error);
      },
    });
  }

  private showError(error: unknown): void {
    const apiError = this.apiErrors.from(error);
    const field = fieldForErrorCode(apiError.code);
    if (field === null) {
      this.topError.set(apiError.message);
    } else {
      this.serverErrors.set({ [field]: apiError.message });
    }
  }

  private clearServerError(rawName: string): void {
    // El contacto de emergencia se rechaza como un par: corregir cualquiera de los dos limpia el aviso.
    const name = rawName === 'emergencyPhone' ? 'emergencyName' : rawName;
    if (this.serverErrors()[name] !== undefined) {
      this.serverErrors.update(({ [name]: _removed, ...rest }) => rest);
    }
  }
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** Fecha local AAAA-MM-DD; `toISOString` daría la de UTC, que de noche ya es la del día siguiente. */
function localIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
