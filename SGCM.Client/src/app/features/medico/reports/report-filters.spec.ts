import { criteriaOf, isReportSortField, isReportType, readReportView, sameCriteria, toQueryParams } from './report-filters';
import { ReportCriteria } from './reports.models';

const CRITERIA: ReportCriteria = {
  type: 'completed', from: '2026-11-01', to: '2026-11-30', status: 'cancelled', patientName: 'Ana', specialtyId: 3,
  sortBy: 'patient', sortDirection: 'descending',
};

describe('report-filters', () => {
  it('los valores heredados del prototipo no son tipos ni columnas de orden', () => {
    expect(isReportType('constructor')).toBe(false);
    expect(isReportType('toString')).toBe(false);
    expect(isReportType('pending')).toBe(true);
    expect(isReportSortField('hasOwnProperty')).toBe(false);
    expect(isReportSortField('status')).toBe(true);
  });

  it('una URL sin parámetros cae en los valores por defecto y no genera el reporte', () => {
    const view = readReportView({});

    expect(view.type).toBe('all');
    expect(view.pageNumber).toBe(1);
    expect(view.criteria).toEqual({ status: null, patientName: '', specialtyId: null, sortBy: 'date', sortDirection: 'ascending' });
    expect(criteriaOf(view)).toBeNull();
  });

  it('ignora los parámetros inválidos', () => {
    const view = readReportView({
      tipo: 'constructor', desde: '1/11/2026', hasta: '2026-11-30', estado: 'toString', especialidad: '1e2', ordenar: 'x', sentido: 'y', pagina: '0',
    });

    expect(view.type).toBe('all');
    expect(view.from).toBeNull();
    expect(view.to).toBe('2026-11-30');
    expect(view.criteria.status).toBeNull();
    expect(view.criteria.specialtyId).toBeNull();
    expect(view.criteria.sortBy).toBe('date');
    expect(view.criteria.sortDirection).toBe('ascending');
    expect(view.pageNumber).toBe(1);
  });

  it('con las dos fechas válidas arma los criterios del reporte', () => {
    const view = readReportView({
      tipo: 'completed', desde: '2026-11-01', hasta: '2026-11-30', estado: 'cancelled', buscar: 'Ana', especialidad: '3',
      ordenar: 'patient', sentido: 'descending', pagina: '4',
    });

    expect(criteriaOf(view)).toEqual(CRITERIA);
    expect(view.pageNumber).toBe(4);
  });

  it('escribe en la URL solo lo que no tiene su valor por defecto', () => {
    expect(toQueryParams({ ...CRITERIA, type: 'all', status: null, patientName: '  ', specialtyId: null, sortBy: 'date', sortDirection: 'ascending' }, 1)).toEqual({
      tipo: null, desde: '2026-11-01', hasta: '2026-11-30', estado: null, especialidad: null, buscar: null, ordenar: null, sentido: null, pagina: null,
    });
    expect(toQueryParams(CRITERIA, 3)).toEqual({
      tipo: 'completed', desde: '2026-11-01', hasta: '2026-11-30', estado: 'cancelled', especialidad: 3, buscar: 'Ana', ordenar: 'patient',
      sentido: 'descending', pagina: 3,
    });
  });

  it('dos criterios iguales piden el mismo reporte aunque el paciente tenga espacios de más', () => {
    expect(sameCriteria(CRITERIA, { ...CRITERIA, patientName: ' Ana ' })).toBe(true);
    expect(sameCriteria(CRITERIA, { ...CRITERIA, to: '2026-12-01' })).toBe(false);
    expect(sameCriteria(CRITERIA, { ...CRITERIA, sortDirection: 'ascending' })).toBe(false);
  });
});
