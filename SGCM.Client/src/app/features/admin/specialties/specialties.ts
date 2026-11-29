import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { fieldError } from '../../acceso/auth-form';
import { placeError, SPECIALTY_FIELDS } from '../admin-errors';
import { AdminSpecialty } from '../admin.models';
import { SPECIALTIES_PAGE_SIZE, SpecialtiesApiService } from './specialties-api.service';

const SEARCH_DEBOUNCE_MS = 300;
const NAME_MAX = 100;
const DESCRIPTION_MAX = 500;

/** Administración del catálogo de especialidades: lista con estado, alta, edición y activación. */
@Component({
  selector: 'app-specialties',
  imports: [ReactiveFormsModule, SkeletonRows, Pagination, LoadingButton],
  templateUrl: './specialties.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpecialtiesPage {
  private readonly api = inject(SpecialtiesApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly pageSize = SPECIALTIES_PAGE_SIZE;
  protected readonly nameMax = NAME_MAX;
  protected readonly descriptionMax = DESCRIPTION_MAX;
  protected readonly search = signal('');
  protected readonly page = signal(1);

  protected readonly results = rxResource({
    params: () => ({ search: this.search(), pageNumber: this.page() }),
    stream: ({ params }) => this.api.list(params),
  });
  /** Solo la primera carga y los cambios de búsqueda o página muestran el skeleton; recargar tras un cambio no. */
  protected readonly initialLoading = computed(() => this.results.status() === 'loading');
  protected readonly errorMessage = computed(() => {
    const error = this.results.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly data = computed(() => (this.results.hasValue() ? this.results.value() : undefined));

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(NAME_MAX)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(DESCRIPTION_MAX)] }),
  });
  protected readonly editing = signal<AdminSpecialty | null>(null);
  protected readonly saving = signal(false);
  /** Especialidad cuya activación está en curso; evita enviar la misma petición dos veces con clics repetidos. */
  private readonly togglingId = signal<number | null>(null);
  protected readonly topError = signal<string | null>(null);
  protected readonly serverErrors = signal<Readonly<Record<string, string>>>({});
  protected readonly fieldError = fieldError;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearSearchTimer());
    for (const [name, control] of Object.entries(this.form.controls)) {
      control.valueChanges.subscribe(() => this.clearServerError(name));
    }
  }

  protected err(name: 'name' | 'description'): string | null {
    return this.serverErrors()[name] ?? fieldError(this.form.controls[name]);
  }

  protected onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.clearSearchTimer();
    this.searchTimer = setTimeout(() => {
      if (value !== this.search()) {
        this.search.set(value);
        this.page.set(1);
      }
    }, SEARCH_DEBOUNCE_MS);
  }

  protected edit(item: AdminSpecialty): void {
    this.editing.set(item);
    this.form.setValue({ name: item.name, description: item.description });
    this.resetErrors();
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.form.reset();
    this.resetErrors();
  }

  protected submit(): void {
    this.resetErrors();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const original = this.editing();
    if (original === null) {
      this.run(this.api.create(value), 'Especialidad creada', 'Los médicos ya pueden agregarla a su perfil.');
      return;
    }

    const patch = this.api.buildPatch(original, value);
    if (patch === null) {
      this.toasts.show('info', 'Sin cambios', 'No modificaste ningún dato de la especialidad.');
      return;
    }
    this.run(this.api.update(original.id, patch), 'Especialidad actualizada', `Guardamos los cambios de ${original.name}.`);
  }

  /** Activa de inmediato; desactivar pide confirmación porque cambia lo que ven los pacientes. */
  protected async toggle(item: AdminSpecialty): Promise<void> {
    if (this.togglingId() !== null) {
      return;
    }
    if (!item.isActive) {
      this.togglingId.set(item.id);
      try {
        await firstValueFrom(this.api.activate(item.id));
        this.toasts.show('success', 'Especialidad activada', `${item.name} vuelve a aparecer en las búsquedas.`);
        this.results.reload();
      } catch (error: unknown) {
        this.toasts.show('error', 'No se pudo activar', this.apiErrors.from(error).message);
      } finally {
        this.togglingId.set(null);
      }
      return;
    }

    const confirmed = await this.confirmService.confirm({
      icon: 'm-trash',
      title: `¿Desactivar ${item.name}?`,
      text: 'Los médicos con esta especialidad dejan de aparecer por ella en las búsquedas. Puedes volver a activarla cuando quieras.',
      confirmLabel: 'Desactivar',
      loadingLabel: 'Desactivando',
      action: async () => {
        try {
          await firstValueFrom(this.api.deactivate(item.id));
        } catch (error: unknown) {
          // El modal muestra este mensaje y se queda abierto.
          throw new Error(this.apiErrors.from(error).message);
        }
      },
    });
    if (confirmed) {
      this.toasts.show('success', 'Especialidad desactivada', `Los médicos ya no aparecen en las búsquedas por ${item.name}.`);
      this.results.reload();
    }
  }

  private run(request: Observable<unknown>, title: string, message: string): void {
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toasts.show('success', title, message);
        this.cancelEdit();
        this.results.reload();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        const placement = placeError(this.apiErrors.from(error), SPECIALTY_FIELDS);
        if (placement.field === null) {
          this.topError.set(placement.message);
        } else {
          this.serverErrors.set({ [placement.field]: placement.message });
        }
      },
    });
  }

  private resetErrors(): void {
    this.topError.set(null);
    this.serverErrors.set({});
  }

  private clearServerError(name: string): void {
    if (this.serverErrors()[name] !== undefined) {
      this.serverErrors.update(({ [name]: _removed, ...rest }) => rest);
    }
  }

  private clearSearchTimer(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }
  }
}
