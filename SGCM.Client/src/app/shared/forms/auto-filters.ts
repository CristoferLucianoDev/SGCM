import { computed, DestroyRef, signal, Signal } from '@angular/core';
import { Router } from '@angular/router';
import { debouncedSearch } from './debounced-search';

/** Query params de una lista: un valor por clave, o `null` para quitarla de la URL. */
export type QueryParams = Record<string, string | number | null>;

/** Qué se leyó de un `<input type="date">`. */
export type DateReading =
  | { readonly kind: 'value'; readonly value: string }
  | { readonly kind: 'empty' }
  | { readonly kind: 'incomplete' };

/** Fecha inicial y final de un rango. */
export type DateRole = 'from' | 'to';

export const DATE_RANGE_ERROR = 'La fecha inicial no puede ser posterior a la fecha final.';

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DEFAULT_SEARCH_DELAY_MS = 400;

/** `true` si el texto es una fecha `yyyy-MM-dd` completa y que existe en el calendario. */
export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY.exec(value);
  if (match === null) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Lee un campo de fecha. Un campo a medias (`badInput`) o con un valor que no es una fecha completa no cuenta: no
 * debe consultar nada ni quitar el filtro mientras la persona sigue escribiendo.
 */
export function readDateInput(input: Pick<HTMLInputElement, 'value' | 'validity'>): DateReading {
  if (input.validity.badInput) {
    return { kind: 'incomplete' };
  }
  if (input.value === '') {
    return { kind: 'empty' };
  }
  return isValidDateKey(input.value) ? { kind: 'value', value: input.value } : { kind: 'incomplete' };
}

export interface AutoFiltersConfig {
  readonly router: Router;
  readonly destroyRef: DestroyRef;
  /** Query params aplicados ahora: los filtros y nada más (ni la página ni el elemento abierto). */
  readonly params: () => QueryParams;
  /** Claves que son filtros: las que quita "Limpiar filtros" y las que cuentan para saber si hay alguno aplicado. */
  readonly filterKeys: readonly string[];
  /** Claves del rango de fechas, si la lista lo tiene. */
  readonly dates?: { readonly fromKey: string; readonly toKey: string };
  /** Clave del texto de búsqueda y su espera, si la lista lo tiene. */
  readonly search?: { readonly key: string; readonly delayMs?: number };
}

/**
 * Filtros que se aplican solos: cada cambio actualiza los query params de la URL y vuelve a la primera página, y la
 * lista, que pide sus datos según la URL, hace una sola petición y cancela la que estuviera en curso.
 *
 * - Selectores: se aplican al elegir una opción.
 * - Fechas: solo cuando están completas y son válidas; un rango invertido muestra el error en el campo y no consulta.
 * - Texto: con la búsqueda con espera de `debouncedSearch`, que no repite lo ya aplicado.
 */
export class AutoFilters {
  private readonly pending: Partial<Record<DateRole, string | null>> = {};
  private readonly rangeError = signal<{ readonly role: DateRole; readonly message: string } | null>(null);
  private readonly searchWithDelay: (text: string) => void;

  /** `true` si hay algún filtro aplicado en la URL. */
  readonly active: Signal<boolean>;

  constructor(private readonly config: AutoFiltersConfig) {
    this.active = computed(() => {
      const params = config.params();
      return config.filterKeys.some((key) => params[key] !== null && params[key] !== undefined && params[key] !== '');
    });
    const search = config.search;
    this.searchWithDelay =
      search === undefined
        ? () => undefined
        : debouncedSearch(
            config.destroyRef,
            search.delayMs ?? DEFAULT_SEARCH_DELAY_MS,
            () => String(config.params()[search.key] ?? ''),
            (text) => this.apply({ [search.key]: text.trim() === '' ? null : text.trim() }),
          );
  }

  /** Aplica cambios a los filtros: conserva los demás, vuelve a la primera página y cierra lo que estuviera abierto. */
  apply(changes: QueryParams): void {
    void this.config.router.navigate([], { queryParams: { ...this.config.params(), ...changes, pagina: null } });
  }

  /** Un selector cambió: la opción vacía quita el filtro. */
  select(key: string, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.apply({ [key]: value === '' ? null : value });
  }

  /** Un campo de fecha cambió. */
  onDate(role: DateRole, event: Event): void {
    const reading = readDateInput(event.target as HTMLInputElement);
    if (reading.kind === 'incomplete') {
      return;
    }
    const dates = this.config.dates;
    if (dates === undefined) {
      return;
    }

    const value = reading.kind === 'value' ? reading.value : null;
    const other: DateRole = role === 'from' ? 'to' : 'from';
    const params = this.config.params();
    const keyOf = (target: DateRole): string => (target === 'from' ? dates.fromKey : dates.toKey);
    const applied = (target: DateRole): string | null => (params[keyOf(target)] as string | null | undefined) ?? null;
    // El otro extremo puede haberse quedado sin aplicar por un rango invertido: se evalúa junto con este.
    const otherValue = this.pending[other] !== undefined ? this.pending[other] : applied(other);
    const candidate: Record<DateRole, string | null> = {
      from: role === 'from' ? value : (otherValue ?? null),
      to: role === 'to' ? value : (otherValue ?? null),
    };

    if (candidate.from !== null && candidate.to !== null && candidate.from > candidate.to) {
      this.pending[role] = value;
      this.rangeError.set({ role, message: DATE_RANGE_ERROR });
      return;
    }

    this.pending.from = undefined;
    this.pending.to = undefined;
    this.rangeError.set(null);
    this.apply({ [dates.fromKey]: candidate.from, [dates.toKey]: candidate.to });
  }

  /** Error del rango de fechas que corresponde a un campo, o `null`. */
  errorFor(role: DateRole): string | null {
    const error = this.rangeError();
    return error !== null && error.role === role ? error.message : null;
  }

  /** Se escribió en el campo de búsqueda: se aplica tras una pausa y solo si cambió. */
  onSearchInput(event: Event): void {
    this.onSearch((event.target as HTMLInputElement).value);
  }

  /** Se escribió texto en el buscador: se aplica tras una pausa y solo si cambió. */
  onSearch(text: string): void {
    this.searchWithDelay(text);
  }

  /** Quita todos los filtros y vuelve a la primera página. */
  clear(): void {
    this.pending.from = undefined;
    this.pending.to = undefined;
    this.rangeError.set(null);
    const cleared: QueryParams = {};
    for (const key of this.config.filterKeys) {
      cleared[key] = null;
    }
    this.apply(cleared);
  }
}
