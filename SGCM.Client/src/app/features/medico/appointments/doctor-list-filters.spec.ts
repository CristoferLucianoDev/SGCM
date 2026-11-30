import { isDoctorStatusFilter, statusesOf } from './doctor-list-filters';

describe('doctor-list-filters', () => {
  it('sin filtro no envía estados: la API devuelve la agenda de pendientes y confirmadas', () => {
    expect(statusesOf(null)).toEqual([]);
  });

  it('un filtro envía su estado y "todas" envía los tres que admite la lista', () => {
    expect(statusesOf('completed')).toEqual(['completed']);
    expect(statusesOf('all')).toEqual(['pending', 'confirmed', 'completed']);
  });

  it('solo reconoce los filtros de la lista, no claves heredadas del prototipo', () => {
    expect(isDoctorStatusFilter('pending')).toBe(true);
    expect(isDoctorStatusFilter('all')).toBe(true);
    expect(isDoctorStatusFilter('cancelled')).toBe(false);
    expect(isDoctorStatusFilter('constructor')).toBe(false);
    expect(isDoctorStatusFilter(undefined)).toBe(false);
  });
});
