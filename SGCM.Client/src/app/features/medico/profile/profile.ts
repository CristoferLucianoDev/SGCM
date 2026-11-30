import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ConfirmActionError, ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { CatalogApiService } from '../../../shared/catalogs/catalog-api.service';
import { listOf } from '../../../shared/catalogs/catalog.models';
import { formatFee, initialsOf, parseId } from '../../../shared/format/format';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { backendRequired, fieldError } from '../../acceso/auth-form';
import { DOCTOR_PROFILE_FIELDS, DOCTOR_PROFILE_RULES, feeProblem, yearsProblem } from './doctor-profile-errors';
import { DoctorProfileApiService } from './doctor-profile-api.service';
import { MyDoctorProfile, DoctorProfileUpdate } from './doctor-profile.models';

type ProfileField = 'phoneNumber' | 'provinceId' | 'municipalityId' | 'addressLine' | 'consultationFee' | 'yearsOfExperience' | 'biography';

/** Longitud máxima sobre el texto sin espacios en los extremos, como la valida el backend. */
function trimmedMax(max: number, message: string) {
  return (control: AbstractControl): ValidationErrors | null =>
    typeof control.value === 'string' && control.value.trim().length > max ? { backend: message } : null;
}

function problemOf(check: (value: string) => string | null) {
  return (control: AbstractControl): ValidationErrors | null => {
    const message = check(control.value as string);
    return message === null ? null : { backend: message };
  };
}

/**
 * Perfil del médico: datos editables, especialidades y vista previa de cómo lo ven los pacientes. Nombre, apellido,
 * licencia y correo son de solo lectura porque la API no los edita. El formulario se rellena desde la API solo en la
 * carga inicial y después de un guardado exitoso, nunca mientras el médico edita.
 */
@Component({
  selector: 'app-doctor-profile',
  imports: [ReactiveFormsModule, RouterLink, LoadingButton],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorProfilePage {
  private readonly api = inject(DoctorProfileApiService);
  private readonly catalogs = inject(CatalogApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);

  /** `true` hasta rellenar el formulario con la carga inicial y de nuevo después de cada guardado exitoso. */
  private fillOnNextLoad = true;

  protected readonly profileResource = rxResource({ stream: () => this.api.get() });
  private readonly kept = keepLastValue(this.profileResource, (error) => {
    // Una recarga fallida no debe dejar pendiente un rellenado que pise lo que el médico esté escribiendo.
    this.fillOnNextLoad = false;
    this.toasts.show('error', 'No pudimos actualizar tu perfil', this.apiErrors.from(error).message);
  });
  protected readonly profile = this.kept.data;
  protected readonly loading = this.kept.initialLoading;
  protected readonly loadProblem = computed(() => {
    const error = this.kept.blockingError();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  protected readonly provinces = rxResource({ stream: () => this.catalogs.listProvinces() });
  protected readonly provinceId = signal<number | null>(null);
  protected readonly municipalities = rxResource({
    params: () => this.provinceId() ?? undefined,
    stream: ({ params }) => this.catalogs.listMunicipalities(params),
  });
  protected readonly provinceOptions = computed(() => listOf(this.provinces));
  protected readonly municipalityOptions = computed(() => listOf(this.municipalities));
  protected readonly activeSpecialties = rxResource({ stream: () => this.catalogs.listSpecialties() });
  /** Especialidades activas que el médico todavía no tiene. */
  protected readonly addable = computed(() => {
    const owned = new Set((this.profile()?.specialties ?? []).map((item) => item.id));
    return listOf(this.activeSpecialties).filter((item) => !owned.has(item.id));
  });

  protected readonly form = new FormGroup({
    phoneNumber: new FormControl('', {
      nonNullable: true,
      validators: [
        backendRequired(DOCTOR_PROFILE_RULES.phoneRequired),
        trimmedMax(DOCTOR_PROFILE_RULES.phoneMax, DOCTOR_PROFILE_RULES.phoneTooLong),
      ],
    }),
    provinceId: new FormControl('', { nonNullable: true, validators: [backendRequired(DOCTOR_PROFILE_RULES.provinceRequired)] }),
    municipalityId: new FormControl('', { nonNullable: true, validators: [backendRequired(DOCTOR_PROFILE_RULES.municipalityRequired)] }),
    addressLine: new FormControl('', {
      nonNullable: true,
      validators: [
        backendRequired(DOCTOR_PROFILE_RULES.addressRequired),
        trimmedMax(DOCTOR_PROFILE_RULES.addressMax, DOCTOR_PROFILE_RULES.addressTooLong),
      ],
    }),
    consultationFee: new FormControl('', { nonNullable: true, validators: [problemOf(feeProblem)] }),
    yearsOfExperience: new FormControl('', { nonNullable: true, validators: [problemOf(yearsProblem)] }),
    biography: new FormControl('', {
      nonNullable: true,
      validators: [
        backendRequired(DOCTOR_PROFILE_RULES.biographyRequired),
        trimmedMax(DOCTOR_PROFILE_RULES.biographyMax, DOCTOR_PROFILE_RULES.biographyTooLong),
      ],
    }),
  });
  protected readonly saving = signal(false);
  protected readonly adding = signal(false);
  protected readonly selectedSpecialty = signal('');
  /** Error de la API al agregar una especialidad; se muestra junto al selector. */
  protected readonly specialtyError = signal<string | null>(null);
  private readonly errors = new ServerErrors(DOCTOR_PROFILE_FIELDS);
  protected readonly topError = this.errors.topError;

  /** Tarjeta que ven los pacientes, armada con el perfil guardado. */
  protected readonly card = computed(() => {
    const saved = this.profile();
    if (saved === undefined) {
      return null;
    }
    const name = `${saved.firstName} ${saved.lastName}`;
    const specialties = saved.specialties.map((item) => item.name).join(', ');
    return {
      initials: initialsOf(name),
      name,
      summary: `${specialties}. ${saved.municipality.name}, ${saved.province.name}. ${saved.yearsOfExperience} años de experiencia. ${formatFee(saved.consultationFee)}.`,
    };
  });

  constructor() {
    // Los datos reales de la API llenan el formulario solo en la carga inicial y después de un guardado exitoso.
    effect(() => {
      const saved = this.profile();
      if (saved !== undefined && this.fillOnNextLoad) {
        this.fillOnNextLoad = false;
        untracked(() => this.fill(saved));
      }
    });

    this.form.controls.provinceId.valueChanges.subscribe((value) => this.onProvinceChange(value));
    for (const [name, control] of Object.entries<AbstractControl>(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
  }

  protected err(name: ProfileField): string | null {
    return this.errors.forField(name) ?? fieldError(this.form.controls[name]);
  }

  protected onSpecialtyChange(event: Event): void {
    this.selectedSpecialty.set((event.target as HTMLSelectElement).value);
    this.specialtyError.set(null);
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

  protected async addSpecialty(): Promise<void> {
    const id = parseId(this.selectedSpecialty());
    if (id === null) {
      this.specialtyError.set('Elige la especialidad que quieres agregar.');
      return;
    }

    this.specialtyError.set(null);
    try {
      if ((await runGuarded(this.adding, this.api.addSpecialty(id))) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.specialtyError.set(this.apiErrors.from(error).message);
      return;
    }
    this.selectedSpecialty.set('');
    this.toasts.show('success', 'Especialidad agregada', 'Ya apareces en las búsquedas de esa especialidad.');
    this.profileResource.reload();
  }

  /** Quita una especialidad con confirmación; si es la última, la API lo rechaza y el motivo se muestra en el modal. */
  protected async removeSpecialty(id: number, name: string): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      icon: 'm-trash',
      title: `¿Quitar ${name}?`,
      text: 'Los pacientes dejarán de encontrarte en esta especialidad.',
      confirmLabel: 'Quitar',
      loadingLabel: 'Quitando',
      action: async () => {
        try {
          await firstValueFrom(this.api.removeSpecialty(id));
        } catch (error: unknown) {
          const apiError = this.apiErrors.from(error);
          throw new ConfirmActionError(apiError.message, apiError.code);
        }
      },
    });
    if (confirmed) {
      this.toasts.show('success', 'Especialidad quitada', `Ya no apareces en las búsquedas de ${name}.`);
      this.profileResource.reload();
    }
  }

  private fill(saved: MyDoctorProfile): void {
    // La provincia se fija antes de rellenar para que el cambio de provincia no borre el municipio guardado.
    this.provinceId.set(saved.province.id);
    this.form.reset({
      phoneNumber: saved.phoneNumber,
      provinceId: String(saved.province.id),
      municipalityId: String(saved.municipality.id),
      addressLine: saved.addressLine,
      consultationFee: String(saved.consultationFee),
      yearsOfExperience: String(saved.yearsOfExperience),
      biography: saved.biography,
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  /** Al cambiar de provincia se piden sus municipios y se pide elegir uno de ellos. */
  private onProvinceChange(value: string): void {
    const province = parseId(value);
    if (province !== this.provinceId()) {
      this.provinceId.set(province);
      this.form.controls.municipalityId.reset('');
    }
  }

  private formValue(): DoctorProfileUpdate {
    const value = this.form.getRawValue();
    return {
      phoneNumber: value.phoneNumber,
      provinceId: Number(value.provinceId),
      municipalityId: Number(value.municipalityId),
      addressLine: value.addressLine,
      consultationFee: Number(value.consultationFee),
      yearsOfExperience: Number(value.yearsOfExperience),
      biography: value.biography,
    };
  }
}
