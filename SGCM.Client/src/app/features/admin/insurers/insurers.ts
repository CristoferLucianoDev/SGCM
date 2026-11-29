import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ToastService } from '../../../core/ui/toast.service';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { fieldError } from '../../acceso/auth-form';
import { INSURER_FIELDS, placeError } from '../admin-errors';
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
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly pageSize = INSURERS_PAGE_SIZE;
  protected readonly limits = { name: NAME_MAX, contactPhone: PHONE_MAX, address: ADDRESS_MAX, website: WEBSITE_MAX };
  protected readonly search = signal('');
  protected readonly page = signal(1);

  protected readonly results = rxResource({
    params: () => ({ search: this.search(), pageNumber: this.page() }),
    stream: ({ params }) => this.api.list(params),
  });
  protected readonly errorMessage = computed(() => {
    const error = this.results.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly data = computed(() => (this.results.hasValue() ? this.results.value() : undefined));

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(NAME_MAX)] }),
    contactPhone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(PHONE_MAX)] }),
    contactEmail: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(ADDRESS_MAX)] }),
    website: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(WEBSITE_MAX), absoluteWebUrl] }),
  });
  protected readonly editing = signal<AdminInsurer | null>(null);
  protected readonly saving = signal(false);
  protected readonly topError = signal<string | null>(null);
  protected readonly serverErrors = signal<Readonly<Record<string, string>>>({});

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearSearchTimer());
    for (const [name, control] of Object.entries(this.form.controls)) {
      control.valueChanges.subscribe(() => this.clearServerError(name));
    }
  }

  protected err(name: InsurerField): string | null {
    const control = this.form.controls[name];
    if (name === 'website' && control.touched && control.hasError('website')) {
      return 'Escribe una dirección completa que empiece con http:// o https://.';
    }
    return this.serverErrors()[name] ?? fieldError(control);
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

  protected edit(item: AdminInsurer): void {
    this.editing.set(item);
    this.form.setValue({
      name: item.name,
      contactPhone: item.contactPhone,
      contactEmail: item.contactEmail,
      address: item.address,
      website: item.website ?? '',
    });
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
      this.run(this.api.register(value), 'Proveedor registrado', 'Los pacientes ya pueden elegirlo en su perfil.');
      return;
    }

    const patch = this.api.buildPatch(original, value);
    if (patch === null) {
      this.toasts.show('info', 'Sin cambios', 'No modificaste ningún dato del proveedor.');
      return;
    }
    this.run(this.api.update(original.id, patch), 'Proveedor actualizado', `Guardamos los cambios de ${original.name}.`);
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
        const placement = placeError(this.apiErrors.from(error), INSURER_FIELDS);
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
