import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiErrorService } from './api-error.service';
import { DownloadedFile, fileNameFromContentDisposition, FileDownloadService } from './file-download.service';

describe('fileNameFromContentDisposition', () => {
  it('sin encabezado o sin nombre devuelve null', () => {
    expect(fileNameFromContentDisposition(null)).toBeNull();
    expect(fileNameFromContentDisposition('attachment')).toBeNull();
  });

  it('lee el nombre entre comillas y el que viene sin ellas', () => {
    expect(fileNameFromContentDisposition('attachment; filename="reporte.pdf"')).toBe('reporte.pdf');
    expect(fileNameFromContentDisposition('attachment; filename=reporte.xlsx; size=10')).toBe('reporte.xlsx');
  });

  it('prefiere filename* y decodifica los acentos', () => {
    const header = "attachment; filename=reporte-citas.pdf; filename*=UTF-8''reporte-m%C3%A9dico.pdf";
    expect(fileNameFromContentDisposition(header)).toBe('reporte-médico.pdf');
  });

  it('si filename* está mal codificado, lo conserva tal cual', () => {
    expect(fileNameFromContentDisposition("attachment; filename*=UTF-8''100%.pdf")).toBe('100%.pdf');
  });

  it('quita los caracteres que un sistema de archivos no admite', () => {
    expect(fileNameFromContentDisposition('attachment; filename="../a:b?.pdf"')).toBe('.._a_b_.pdf');
  });
});

describe('FileDownloadService', () => {
  let service: FileDownloadService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(FileDownloadService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('pide el archivo como blob y devuelve el nombre del encabezado', () => {
    let file: DownloadedFile | undefined;
    service.postForFile('/api/export', { format: 'pdf' }).subscribe((value) => (file = value));

    const request = http.expectOne('/api/export');
    expect(request.request.method).toBe('POST');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.body).toEqual({ format: 'pdf' });
    request.flush(new Blob(['x']), { headers: { 'Content-Disposition': 'attachment; filename=reporte.pdf' } });

    expect(file?.fileName).toBe('reporte.pdf');
    expect(file?.blob.size).toBe(1);
  });

  it('sin Content-Disposition el nombre queda en null para usar el descriptivo', () => {
    let file: DownloadedFile | undefined;
    service.postForFile('/api/export', {}).subscribe((value) => (file = value));

    http.expectOne('/api/export').flush(new Blob(['x']));

    expect(file?.fileName).toBeNull();
  });

  it('un error de la API llega como blob y se vuelve a leer como ProblemDetails con su code', async () => {
    const problem = new Blob([JSON.stringify({ title: 'No hay citas para exportar.', code: 'Report.EmptyReport' })]);
    const failure = new Promise<HttpErrorResponse>((resolve) =>
      service.postForFile('/api/export', {}).subscribe({ error: (error: HttpErrorResponse) => resolve(error) }),
    );

    http.expectOne('/api/export').flush(problem, { status: 400, statusText: 'Bad Request' });
    const error = await failure;

    expect(error.status).toBe(400);
    expect(TestBed.inject(ApiErrorService).from(error)).toEqual({
      status: 400, code: 'Report.EmptyReport', message: 'No hay citas para exportar.',
    });
  });

  it('un error con un cuerpo que no es JSON se conserva con el estado', async () => {
    const failure = new Promise<HttpErrorResponse>((resolve) =>
      service.postForFile('/api/export', {}).subscribe({ error: (error: HttpErrorResponse) => resolve(error) }),
    );

    http.expectOne('/api/export').flush(new Blob(['<html>']), { status: 500, statusText: 'Error' });

    expect((await failure).status).toBe(500);
  });

  it('guarda con un enlace temporal, con el nombre de la API o el descriptivo, y libera la URL', () => {
    vi.useFakeTimers();
    const revoked = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:prueba', revokeObjectURL: revoked });
    const clicked: { download: string; href: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href });
    });

    service.save({ blob: new Blob(['x']), fileName: 'de-la-api.pdf' }, 'descriptivo.pdf');
    service.save({ blob: new Blob(['x']), fileName: null }, 'descriptivo.pdf');
    vi.runAllTimers();

    expect(clicked.map((item) => item.download)).toEqual(['de-la-api.pdf', 'descriptivo.pdf']);
    expect(clicked[0].href).toBe('blob:prueba');
    expect(revoked).toHaveBeenCalledTimes(2);
    expect(document.querySelector('a[download]')).toBeNull();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
