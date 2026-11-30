import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { CatalogApiService } from '../../../shared/catalogs/catalog-api.service';
import { CatalogItem, listOf } from '../../../shared/catalogs/catalog.models';
import { formatFee, initialsOf, parseId } from '../../../shared/format/format';
import { AutoFilters } from '../../../shared/forms/auto-filters';
import { ClearFilters } from '../../../shared/clear-filters/clear-filters';
import { Pagination } from '../../../shared/pagination/pagination';
import { PublicHeader } from '../../../shared/public-header/public-header';
import { SiteFooter } from '../../../shared/site-footer/site-footer';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { DoctorSearchFilters, DoctorSummary } from '../doctor.models';
import { DOCTORS_PAGE_SIZE, DoctorsApiService } from '../doctors-api.service';
import { DoctorProfileDialog } from './doctor-profile-dialog/doctor-profile-dialog';
import { HOW_IT_WORKS } from './home.content';

type QueryParams = Record<string, string | number | null>;

/**
 * Inicio público: buscador de médicos y explicación de cómo reservar. Los filtros, la página y el
 * perfil abierto viven en los query params de la URL, así una búsqueda se puede recargar y compartir.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, ClearFilters, PublicHeader, SiteFooter, SkeletonRows, Pagination, DoctorProfileDialog],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly router = inject(Router);
  private readonly doctorsApi = inject(DoctorsApiService);
  private readonly catalogs = inject(CatalogApiService);
  private readonly apiErrors = inject(ApiErrorService);

  /** Query params de la URL, enlazados por `withComponentInputBinding`. */
  readonly nombre = input<string | undefined>();
  readonly especialidad = input<string | undefined>();
  readonly provincia = input<string | undefined>();
  readonly municipio = input<string | undefined>();
  readonly pagina = input<string | undefined>();
  readonly medico = input<string | undefined>();

  protected readonly steps = HOW_IT_WORKS;
  protected readonly pageSize = DOCTORS_PAGE_SIZE;

  protected readonly filters = computed<DoctorSearchFilters>(() => ({
    search: this.nombre() ?? '',
    specialtyId: parseId(this.especialidad()),
    provinceId: parseId(this.provincia()),
    // Sin provincia el formulario no puede mostrar ni quitar un municipio, así que tampoco se filtra por él.
    municipalityId: parseId(this.provincia()) === null ? null : parseId(this.municipio()),
    pageNumber: parseId(this.pagina()) ?? 1,
  }));
  protected readonly profileId = computed(() => parseId(this.medico()));

  /** Filtros que se aplican solos: cada cambio actualiza la URL, vuelve a la página 1 y cierra el perfil abierto. */
  protected readonly autoFilters = new AutoFilters({
    router: this.router,
    destroyRef: inject(DestroyRef),
    params: () => {
      const filters = this.filters();
      const name = filters.search.trim();
      return {
        nombre: name === '' ? null : name,
        especialidad: filters.specialtyId,
        provincia: filters.provinceId,
        municipio: filters.municipalityId,
      };
    },
    filterKeys: ['nombre', 'especialidad', 'provincia', 'municipio'],
    search: { key: 'nombre' },
  });

  protected readonly specialties = rxResource({ stream: () => this.catalogs.listSpecialties() });
  protected readonly provinces = rxResource({ stream: () => this.catalogs.listProvinces() });
  /** Se cargan al elegir la provincia; sin provincia el recurso queda inactivo. */
  protected readonly municipalities = rxResource({
    params: () => this.filters().provinceId ?? undefined,
    stream: ({ params }) => this.catalogs.listMunicipalities(params),
  });
  protected readonly results = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.doctorsApi.search(params),
  });

  protected readonly specialtyOptions = computed(() => listOf(this.specialties));
  protected readonly provinceOptions = computed(() => listOf(this.provinces));
  protected readonly municipalityOptions = computed(() => listOf(this.municipalities));
  protected readonly errorMessage = computed(() => {
    const error = this.results.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly heading = computed(() => {
    const filters = this.filters();
    const specialty = nameOf(this.specialtyOptions(), filters.specialtyId);
    const province = nameOf(this.provinceOptions(), filters.provinceId);
    if (specialty && province) {
      return `${specialty} en ${province}`;
    }
    return specialty ?? (province ? `Médicos en ${province}` : 'Médicos disponibles');
  });

  protected readonly initialsOf = initialsOf;
  protected readonly formatFee = formatFee;

  constructor() {
    // Una página fuera de rango (por ejemplo ?pagina=99 en una URL vieja) lleva a la última real.
    effect(() => {
      const page = this.results.hasValue() ? this.results.value() : undefined;
      if (page && page.items.length === 0 && page.totalCount > 0) {
        this.goToPage(Math.ceil(page.totalCount / page.pageSize));
      }
    });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], {
      queryParams: this.queryParams({ ...this.filters(), pageNumber: page }, this.profileId()),
    });
  }

  protected openProfile(doctorId: number): void {
    void this.router.navigate([], { queryParams: this.queryParams(this.filters(), doctorId) });
  }

  protected closeProfile(): void {
    void this.router.navigate([], { queryParams: this.queryParams(this.filters()) });
  }

  /** Al cambiar de provincia se quita el municipio, que ya no corresponde. */
  protected onProvinceChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.autoFilters.apply({ provincia: value === '' ? null : value, municipio: null });
  }

  protected specialtyNames(doctor: DoctorSummary): string {
    return doctor.specialties.map((specialty) => specialty.name).join(', ');
  }

  /** Query params de la URL; los vacíos se omiten para que la URL de una búsqueda sin filtros sea `/`. */
  private queryParams(filters: DoctorSearchFilters, doctorId: number | null = null): QueryParams {
    const name = filters.search.trim();
    return {
      nombre: name === '' ? null : name,
      especialidad: filters.specialtyId,
      provincia: filters.provinceId,
      municipio: filters.municipalityId,
      pagina: filters.pageNumber > 1 ? filters.pageNumber : null,
      medico: doctorId,
    };
  }
}

function nameOf(items: readonly CatalogItem[] | undefined, id: number | null): string | null {
  return id === null ? null : (items?.find((item) => item.id === id)?.name ?? null);
}
