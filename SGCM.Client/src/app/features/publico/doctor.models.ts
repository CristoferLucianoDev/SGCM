import { CatalogItem } from '../../shared/catalogs/catalog.models';

/** Médico de un resultado de GET /api/doctors. */
export interface DoctorSummary {
  readonly id: number;
  readonly fullName: string;
  readonly specialties: readonly CatalogItem[];
  readonly province: CatalogItem;
  readonly municipality: CatalogItem;
  readonly consultationFee: number;
}

/** Respuesta paginada de GET /api/doctors. */
export interface DoctorSearchPage {
  readonly items: readonly DoctorSummary[];
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

/** Perfil público de GET /api/doctors/{id}/profile. */
export interface DoctorProfile {
  readonly id: number;
  readonly fullName: string;
  readonly specialties: readonly CatalogItem[];
  readonly province: CatalogItem;
  readonly municipality: CatalogItem;
  readonly addressLine: string;
  readonly consultationFee: number;
  readonly yearsOfExperience: number;
  readonly biography: string;
}

/** Filtros del buscador; todos son opcionales salvo la página. */
export interface DoctorSearchFilters {
  readonly search: string;
  readonly specialtyId: number | null;
  readonly provinceId: number | null;
  readonly municipalityId: number | null;
  readonly pageNumber: number;
}
