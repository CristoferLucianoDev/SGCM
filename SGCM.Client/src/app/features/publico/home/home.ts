import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { CatalogApiService } from '../../../shared/catalogs/catalog-api.service';
import { CatalogItem, listOf } from '../../../shared/catalogs/catalog.models';
import { formatFee, initialsOf, parseId } from '../../../shared/format/format';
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
  imports: [RouterLink, PublicHeader, SiteFooter, SkeletonRows, Pagination, DoctorProfileDialog],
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
  protected readonly hasFilters = computed(() => {
    const filters = this.filters();
    return filters.search.trim() !== '' || filters.specialtyId !== null || filters.provinceId !== null
      || filters.municipalityId !== null;
  });

  /** Lo que el usuario va escribiendo; se vuelve a alinear con la URL cada vez que esta cambia. */
  protected readonly draftName = linkedSignal(() => this.nombre() ?? '');
  protected readonly draftSpecialty = linkedSignal(() => parseId(this.especialidad()));
  protected readonly draftProvince = linkedSignal(() => parseId(this.provincia()));
  protected readonly draftMunicipality = linkedSignal(() => this.filters().municipalityId);

  protected readonly specialties = rxResource({ stream: () => this.catalogs.listSpecialties() });
  protected readonly provinces = rxResource({ stream: () => this.catalogs.listProvinces() });
  /** Se cargan al elegir la provincia; sin provincia el recurso queda inactivo. */
  protected readonly municipalities = rxResource({
    params: () => this.draftProvince() ?? undefined,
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

  protected search(): void {
    const target = this.queryParams({
      search: this.draftName(),
      specialtyId: this.draftSpecialty(),
      provinceId: this.draftProvince(),
      municipalityId: this.draftMunicipality(),
      pageNumber: 1,
    });
    // Navegar a la misma URL no hace nada: con los mismos filtros, Buscar vuelve a pedir los resultados.
    if (this.profileId() === null && JSON.stringify(target) === JSON.stringify(this.queryParams(this.filters()))) {
      this.results.reload();
      return;
    }
    void this.router.navigate([], { queryParams: target });
  }

  protected clearFilters(): void {
    void this.router.navigate([], { queryParams: {} });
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

  protected onProvinceChange(event: Event): void {
    this.draftProvince.set(parseId((event.target as HTMLSelectElement).value));
    this.draftMunicipality.set(null);
  }

  protected onSpecialtyChange(event: Event): void {
    this.draftSpecialty.set(parseId((event.target as HTMLSelectElement).value));
  }

  protected onMunicipalityChange(event: Event): void {
    this.draftMunicipality.set(parseId((event.target as HTMLSelectElement).value));
  }

  protected onNameInput(event: Event): void {
    this.draftName.set((event.target as HTMLInputElement).value);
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
