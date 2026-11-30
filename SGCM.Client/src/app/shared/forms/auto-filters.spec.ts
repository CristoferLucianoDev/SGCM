import { DestroyRef, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AutoFilters, DATE_RANGE_ERROR, isValidDateKey, QueryParams, readDateInput } from './auto-filters';

function dateEvent(value: string, badInput = false): Event {
  return { target: { value, validity: { badInput } } } as unknown as Event;
}

function selectEvent(value: string): Event {
  return { target: { value } } as unknown as Event;
}

describe('isValidDateKey y readDateInput', () => {
  it('solo acepta fechas completas que existen', () => {
    expect(isValidDateKey('2026-12-04')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2026-12-4')).toBe(false);
    expect(isValidDateKey('20267-01-01')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
  });

  it('un campo a medias o con un valor que no es una fecha no cuenta', () => {
    expect(readDateInput({ value: '', validity: { badInput: true } as ValidityState })).toEqual({ kind: 'incomplete' });
    expect(readDateInput({ value: '2026-13-40', validity: { badInput: false } as ValidityState })).toEqual({ kind: 'incomplete' });
  });

  it('un campo vacío es un filtro quitado y uno completo es un valor', () => {
    expect(readDateInput({ value: '', validity: { badInput: false } as ValidityState })).toEqual({ kind: 'empty' });
    expect(readDateInput({ value: '2026-12-04', validity: { badInput: false } as ValidityState })).toEqual({
      kind: 'value', value: '2026-12-04',
    });
  });
});

describe('AutoFilters', () => {
  let navigate: ReturnType<typeof vi.fn>;
  let current: ReturnType<typeof signal<QueryParams>>;
  let filters: AutoFilters;

  const lastParams = (): QueryParams => (navigate.mock.calls.at(-1) as [unknown[], { queryParams: QueryParams }])[1].queryParams;

  beforeEach(() => {
    vi.useFakeTimers();
    navigate = vi.fn(() => Promise.resolve(true));
    current = signal<QueryParams>({ estado: null, desde: null, hasta: null, buscar: null, paciente: 7 });
    filters = new AutoFilters({
      router: { navigate } as unknown as Router,
      destroyRef: { onDestroy: vi.fn() } as unknown as DestroyRef,
      params: () => current(),
      filterKeys: ['estado', 'desde', 'hasta', 'buscar'],
      dates: { fromKey: 'desde', toKey: 'hasta' },
      search: { key: 'buscar', delayMs: 400 },
    });
  });

  afterEach(() => vi.useRealTimers());

  it('un selector aplica su valor, vuelve a la página 1 y conserva lo demás', () => {
    current.set({ ...current(), desde: '2026-12-01' });

    filters.select('estado', selectEvent('pending'));

    expect(lastParams()).toEqual({ estado: 'pending', desde: '2026-12-01', hasta: null, buscar: null, paciente: 7, pagina: null });
  });

  it('la opción vacía de un selector quita el filtro', () => {
    current.set({ ...current(), estado: 'pending' });

    filters.select('estado', selectEvent(''));

    expect(lastParams()['estado']).toBeNull();
  });

  it('una fecha completa y válida se aplica', () => {
    filters.onDate('from', dateEvent('2026-12-01'));

    expect(lastParams()).toMatchObject({ desde: '2026-12-01', hasta: null, pagina: null });
    expect(filters.errorFor('from')).toBeNull();
  });

  it('una fecha a medias no consulta ni quita el filtro', () => {
    current.set({ ...current(), desde: '2026-12-01' });

    filters.onDate('from', dateEvent('', true));

    expect(navigate).not.toHaveBeenCalled();
  });

  it('vaciar una fecha quita ese filtro', () => {
    current.set({ ...current(), desde: '2026-12-01' });

    filters.onDate('from', dateEvent(''));

    expect(lastParams()['desde']).toBeNull();
  });

  it('un rango invertido muestra el error en el campo editado y no consulta', () => {
    current.set({ ...current(), hasta: '2026-12-10' });

    filters.onDate('from', dateEvent('2026-12-20'));

    expect(navigate).not.toHaveBeenCalled();
    expect(filters.errorFor('from')).toBe(DATE_RANGE_ERROR);
    expect(filters.errorFor('to')).toBeNull();
  });

  it('al corregir el otro extremo se aplica el rango completo y desaparece el error', () => {
    current.set({ ...current(), hasta: '2026-12-10' });
    filters.onDate('from', dateEvent('2026-12-20'));

    filters.onDate('to', dateEvent('2026-12-31'));

    expect(lastParams()).toMatchObject({ desde: '2026-12-20', hasta: '2026-12-31' });
    expect(filters.errorFor('from')).toBeNull();
  });

  it('el texto se aplica tras la pausa y solo si cambió', () => {
    filters.onSearch('maria');
    filters.onSearch('maría');
    vi.advanceTimersByTime(399);
    expect(navigate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(lastParams()).toMatchObject({ buscar: 'maría', pagina: null });

    current.set({ ...current(), buscar: 'maría' });
    filters.onSearch('maría');
    vi.advanceTimersByTime(500);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('un texto en blanco quita el filtro de búsqueda', () => {
    current.set({ ...current(), buscar: 'ana' });

    filters.onSearch('   ');
    vi.advanceTimersByTime(400);

    expect(lastParams()['buscar']).toBeNull();
  });

  it('active indica si hay algún filtro aplicado, sin contar lo que no es filtro', () => {
    expect(filters.active()).toBe(false);

    current.set({ ...current(), estado: 'pending' });

    expect(filters.active()).toBe(true);
  });

  it('limpiar quita todos los filtros, conserva lo que no es filtro y vuelve a la página 1', () => {
    current.set({ estado: 'pending', desde: '2026-12-01', hasta: '2026-12-10', buscar: 'ana', paciente: 7 });
    filters.onDate('from', dateEvent('2026-12-20'));

    filters.clear();

    expect(lastParams()).toEqual({ estado: null, desde: null, hasta: null, buscar: null, paciente: 7, pagina: null });
    expect(filters.errorFor('from')).toBeNull();
  });
});
