import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DownloadedFile } from '../../../core/http/file-download.service';
import { exportFallbackName, ReportsApiService } from './reports-api.service';
import { ReportCriteria, ReportQuery } from './reports.models';

const CRITERIA: ReportCriteria = {
  type: 'completed', from: '2026-11-01', to: '2026-11-30', status: null, patientName: '', specialtyId: null,
  sortBy: 'date', sortDirection: 'ascending',
};

describe('ReportsApiService', () => {
  let api: ReportsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ReportsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sin filtros opcionales envía solo el tipo, el rango, el orden y la página', () => {
    const query: ReportQuery = { ...CRITERIA, pageNumber: 2 };
    api.get(query).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/appointment-reports');
    const params = request.request.params;
    expect(params.get('type')).toBe('completed');
    expect(params.get('from')).toBe('2026-11-01');
    expect(params.get('to')).toBe('2026-11-30');
    expect(params.get('sortBy')).toBe('date');
    expect(params.get('sortDirection')).toBe('ascending');
    expect(params.get('pageNumber')).toBe('2');
    expect(params.get('pageSize')).toBe('10');
    expect(params.has('status')).toBe(false);
    expect(params.has('patientName')).toBe(false);
    expect(params.has('specialtyId')).toBe(false);
    request.flush({ totals: [], items: [], pageNumber: 2, pageSize: 10, totalCount: 0 });
  });

  it('envía los filtros que hay, con el paciente recortado', () => {
    api.get({ ...CRITERIA, status: 'cancelled', patientName: ' maria ', specialtyId: 4, sortBy: 'patient', sortDirection: 'descending', pageNumber: 1 }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/doctors/me/appointment-reports');
    const params = request.request.params;
    expect(params.get('status')).toBe('cancelled');
    expect(params.get('patientName')).toBe('maria');
    expect(params.get('specialtyId')).toBe('4');
    expect(params.get('sortBy')).toBe('patient');
    expect(params.get('sortDirection')).toBe('descending');
    request.flush({ totals: [], items: [], pageNumber: 1, pageSize: 10, totalCount: 0 });
  });

  it('exporta con POST a la ruta de exportación con el formato y los mismos criterios', () => {
    let file: DownloadedFile | undefined;
    api.exportFile({ ...CRITERIA, status: 'pending', patientName: ' ana ', specialtyId: 2 }, 'xlsx').subscribe((value) => (file = value));

    const request = http.expectOne('/api/doctors/me/appointment-reports/export');
    expect(request.request.method).toBe('POST');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.body).toEqual({
      format: 'xlsx', type: 'completed', from: '2026-11-01', to: '2026-11-30', status: 'pending', patientName: 'ana',
      specialtyId: 2, sortBy: 'date', sortDirection: 'ascending',
    });
    request.flush(new Blob(['x']), { headers: { 'Content-Disposition': 'attachment; filename=citas.xlsx' } });

    expect(file?.fileName).toBe('citas.xlsx');
  });

  it('en la exportación un paciente vacío viaja como null', () => {
    api.exportFile(CRITERIA, 'pdf').subscribe();

    const request = http.expectOne('/api/doctors/me/appointment-reports/export');
    expect((request.request.body as { patientName: string | null }).patientName).toBeNull();
    request.flush(new Blob());
  });

  it('el nombre descriptivo lleva el tipo, el rango y la extensión del formato', () => {
    expect(exportFallbackName(CRITERIA, 'docx')).toBe('reporte-citas-completed-2026-11-01-2026-11-30.docx');
    expect(exportFallbackName({ ...CRITERIA, type: 'all' }, 'pdf')).toBe('reporte-citas-all-2026-11-01-2026-11-30.pdf');
  });
});
