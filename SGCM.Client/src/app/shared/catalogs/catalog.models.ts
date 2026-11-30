/** Elemento de un catálogo con id y nombre (provincias, municipios). */
export interface CatalogItem {
  readonly id: number;
  readonly name: string;
}

/** Especialidad activa, tal como la devuelve GET /api/specialties. */
export interface Specialty extends CatalogItem {
  readonly description: string;
}

/** Proveedor de seguros activo, tal como lo devuelve GET /api/insurance-providers. */
export type InsuranceProvider = CatalogItem;

/** Página de resultados de los listados de catálogos, tal como la devuelve la API. */
export interface CatalogPage<T> {
  readonly items: readonly T[];
  readonly pageNumber: number;
  readonly pageSize: number;
  /** Total de elementos del catálogo, sumando todas las páginas. */
  readonly totalCount: number;
}

/**
 * Lista de un recurso de catálogo para usar en plantillas: vacía mientras carga o si falló. Leer
 * `value()` de un recurso en error lanza una excepción, así que siempre se pregunta antes.
 */
export function listOf<T>(resource: { hasValue(): boolean; value(): readonly T[] | undefined }): readonly T[] {
  return resource.hasValue() ? (resource.value() ?? []) : [];
}
