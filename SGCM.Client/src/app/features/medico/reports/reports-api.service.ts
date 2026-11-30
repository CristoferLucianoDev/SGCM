import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DOCTOR_API } from '../../../core/http/api-paths';
import { DownloadedFile, FileDownloadService } from '../../../core/http/file-download.service';
import { AppointmentReport, ReportCriteria, ReportFormat, ReportQuery } from './reports.models';

/** Filas por página del reporte en pantalla (la API admite de 1 a 100). */
export const REPORT_PAGE_SIZE = 10;

/** Reporte de citas del médico autenticado y su exportación. */
@Injectable({ providedIn: 'root' })
export class ReportsApiService {
  private readonly http = inject(HttpClient);
  private readonly downloads = inject(FileDownloadService);

  /** Filtra, ordena y pagina el reporte; los filtros vacíos no se envían. */
  get(query: ReportQuery): Observable<AppointmentReport> {
    let params = new HttpParams()
      .set('type', query.type)
      .set('from', query.from)
      .set('to', query.to)
      .set('sortBy', query.sortBy)
      .set('sortDirection', query.sortDirection)
      .set('pageNumber', query.pageNumber)
      .set('pageSize', REPORT_PAGE_SIZE);
    if (query.status !== null) {
      params = params.set('status', query.status);
    }
    if (query.patientName.trim() !== '') {
      params = params.set('patientName', query.patientName.trim());
    }
    if (query.specialtyId !== null) {
      params = params.set('specialtyId', query.specialtyId);
    }
    return this.http.get<AppointmentReport>(DOCTOR_API.appointmentReports, { params });
  }

  /** Pide el archivo del reporte con los mismos criterios que el reporte en pantalla. */
  exportFile(criteria: ReportCriteria, format: ReportFormat): Observable<DownloadedFile> {
    return this.downloads.postForFile(DOCTOR_API.appointmentReportsExport, {
      format,
      type: criteria.type,
      from: criteria.from,
      to: criteria.to,
      status: criteria.status,
      patientName: criteria.patientName.trim() === '' ? null : criteria.patientName.trim(),
      specialtyId: criteria.specialtyId,
      sortBy: criteria.sortBy,
      sortDirection: criteria.sortDirection,
    });
  }

  /** Entrega el archivo al navegador con el nombre de la API o, si no lo trae, con uno descriptivo. */
  save(file: DownloadedFile, criteria: ReportCriteria, format: ReportFormat): void {
    this.downloads.save(file, exportFallbackName(criteria, format));
  }
}

/** Nombre descriptivo del archivo, por ejemplo `reporte-citas-completed-2026-11-01-2026-11-30.pdf`. */
export function exportFallbackName(criteria: Pick<ReportCriteria, 'type' | 'from' | 'to'>, format: ReportFormat): string {
  return `reporte-citas-${criteria.type}-${criteria.from}-${criteria.to}.${format}`;
}
