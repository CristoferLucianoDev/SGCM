import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ToastService } from '../../../core/ui/toast.service';
import { debouncedSearch } from '../../../shared/forms/debounced-search';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { fieldError } from '../../acceso/auth-form';
import { INSURER_FIELDS } from '../admin-errors';
import { AdminInsurer } from '../admin.models';
import { INSURERS_PAGE_SIZE, InsurersApiService } from './insurers-api.service';

const SEARCH_DEBOUNCE_MS = 300;
const NAME_MAX = 150;
const PHONE_MAX = 20;
const ADDRESS_MAX = 250;
const WEBSITE_MAX = 250;

type InsurerField = 'name' | 'contactPhone' | 'contactEmail' | 'address' | 'website';

/** El sitio web, si se escribe, debe ser una URL absoluta http o https (misma regla que `InsuranceProvider.WebsiteInvalid`). */
function absoluteWebUrl(control: AbstractControl): ValidationErrors | null {
  const value = (control.value as string).trim();
  if (value === '') {
    return null;
  }
  try {
    const protocol = new URL(value).protocol;
    return protocol === 'http:' || protocol === 'https:' ? null : { website: true };
  } catch {
    return { website: true };
  }
}

/** Administración de proveedores de seguro médico: lista, registro y edición. */
@Component({
  selector: 'app-insurers',
  imports: [ReactiveFormsModule, SkeletonTable, Pagination, LoadingButton],
  templateUrl: './insurers.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsurersPage {
  private readonly api = inject(InsurersApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  protected readonly pageSize = INSURERS_PAGE_SIZE;
  protected readonly limits = { name: NAME_MAX, contactPhone: PHONE_MAX, address: ADDRESS_MAX, website: WEBSITE_MAX };
  protected readonly search = signal('');
  protected readonly page = signal(1);

  protected readonly results = rxResource({
    params: () => ({ search: this.search(), pageNumber: this.page() }),
    stream: ({ params }) => this.api.list(params),
  });
  private readonly kept = keepLastValue(this.results, (error) =>
    this.toasts.show('error', 'No pudimos actualizar la lista', this.apiErrors.from(error).message),
  );
  protected readonly data = this.kept.data;
  protected readonly errorMessage = computed(() => {
    const error = this.kept.blockingError();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(NAME_MAX)] }),
    contactPhone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(PHONE_MAX)] }),
    contactEmail: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(ADDRESS_MAX)] }),
    website: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(WEBSITE_MAX), absoluteWebUrl] }),
  });
  protected readonly editing = signal<AdminInsurer | null>(null);
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(INSURER_FIELDS);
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

  protected err(name: InsurerField): string | null {
    const control = this.form.controls[name];
    if (name === 'website' && control.touched && control.hasError('website')) {
      return 'Escribe una dirección completa que empiece con http:// o https://.';
    }
    return this.errors.forField(name) ?? fieldError(control);
  }

  /** Quita la búsqueda aplicada y vuelve a la primera página. */
  protected clearFilters(): void {
    this.search.set('');
    this.page.set(1);
  }

  protected onSearch(event: Event): void {
    this.searchWithDelay((event.target as HTMLInputElement).value);
  }

  protected edit(item: AdminInsurer): void {
    this.editing.set(item);
    this.form.setValue({
      name: item.name,
      contactPhone: item.contactPhone,
      contactEmail: item.contactEmail,
      address: item.address,
      website: item.website ?? '',
    });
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
      await this.run(this.api.register(value), 'Proveedor registrado', 'Los pacientes ya pueden elegirlo en su perfil.');
      return;
    }

    const patch = this.api.buildPatch(original, value);
    if (patch === null) {
      this.toasts.show('info', 'Sin cambios', 'No modificaste ningún dato del proveedor.');
      return;
    }
    await this.run(this.api.update(original.id, patch), 'Proveedor actualizado', `Guardamos los cambios de ${original.name}.`);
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
