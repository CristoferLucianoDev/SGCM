import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { debouncedSearch } from '../../../shared/forms/debounced-search';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { fieldError } from '../../acceso/auth-form';
import { SPECIALTY_FIELDS } from '../admin-errors';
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

  protected readonly pageSize = SPECIALTIES_PAGE_SIZE;
  protected readonly nameMax = NAME_MAX;
  protected readonly descriptionMax = DESCRIPTION_MAX;
  protected readonly search = signal('');
  protected readonly page = signal(1);

  protected readonly results = rxResource({
    params: () => ({ search: this.search(), pageNumber: this.page() }),
    stream: ({ params }) => this.api.list(params),
  });
  private readonly kept = keepLastValue(this.results, (error) =>
    this.toasts.show('error', 'No pudimos actualizar la lista', this.apiErrors.from(error).message),
  );
  protected readonly initialLoading = this.kept.initialLoading;
  protected readonly data = this.kept.data;
  protected readonly errorMessage = computed(() => {
    const error = this.kept.blockingError();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(NAME_MAX)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(DESCRIPTION_MAX)] }),
  });
  protected readonly editing = signal<AdminSpecialty | null>(null);
  protected readonly saving = signal(false);
  /** Especialidad cuya activación está en curso; evita enviar la misma petición dos veces con clics repetidos. */
  private readonly togglingId = signal<number | null>(null);
  private readonly errors = new ServerErrors(SPECIALTY_FIELDS);
  protected readonly topError = this.errors.topError;

  private readonly searchWithDelay = debouncedSearch(
    inject(DestroyRef), SEARCH_DEBOUNCE_MS, () => this.search(),
    (value) => {
      this.search.set(value);
      this.page.set(1);
    },
  );

  constructor() {
    for (const [name, control] of Object.entries(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
  }

  protected err(name: 'name' | 'description'): string | null {
    return this.errors.forField(name) ?? fieldError(this.form.controls[name]);
  }

  /** Quita la búsqueda aplicada y vuelve a la primera página. */
  protected clearFilters(): void {
    this.search.set('');
    this.page.set(1);
  }

  protected onSearch(event: Event): void {
    this.searchWithDelay((event.target as HTMLInputElement).value);
  }

  protected edit(item: AdminSpecialty): void {
    this.editing.set(item);
    this.form.setValue({ name: item.name, description: item.description });
    this.errors.clear();
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.form.reset();
    this.errors.clear();
  }

  protected async submit(): Promise<void> {
    this.errors.clear();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const original = this.editing();
    if (original === null) {
      await this.run(this.api.create(value), 'Especialidad creada', 'Los médicos ya pueden agregarla a su perfil.');
      return;
    }

    const patch = this.api.buildPatch(original, value);
    if (patch === null) {
      this.toasts.show('info', 'Sin cambios', 'No modificaste ningún dato de la especialidad.');
      return;
    }
    await this.run(this.api.update(original.id, patch), 'Especialidad actualizada', `Guardamos los cambios de ${original.name}.`);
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

  private async run(request: Observable<unknown>, title: string, message: string): Promise<void> {
    try {
      if ((await runGuarded(this.saving, request)) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show('success', title, message);
    this.cancelEdit();
    this.results.reload();
  }
}
