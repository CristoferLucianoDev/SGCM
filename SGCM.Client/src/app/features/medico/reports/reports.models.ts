import { AppointmentStatus } from '../../paciente/paciente.models';

/** Tipos de reporte del contrato (`AppointmentReportType`), por nombre en minúsculas. */
export type ReportType = 'all' | 'completed' | 'cancelled' | 'pending';
export type ReportSortField = 'date' | 'patient' | 'status';
export type ReportSortDirection = 'ascending' | 'descending';
/** Formatos de archivo del contrato (`AppointmentReportFormat`). */
export type ReportFormat = 'pdf' | 'xlsx' | 'docx';

/** Criterios compartidos por el reporte en pantalla y la exportación. */
export interface ReportCriteria {
  readonly type: ReportType;
  /** Fechas locales `yyyy-MM-dd`, ambas incluidas. */
  readonly from: string;
  readonly to: string;
  readonly status: AppointmentStatus | null;
  readonly patientName: string;
  readonly specialtyId: number | null;
  readonly sortBy: ReportSortField;
  readonly sortDirection: ReportSortDirection;
}

export interface ReportQuery extends ReportCriteria {
  readonly pageNumber: number;
}

/** Fila del reporte, en hora local y sin identificadores internos. */
export interface ReportRow {
  readonly date: string;
  readonly startTime: string;
  readonly patientName: string;
  readonly specialtyName: string;
  readonly status: AppointmentStatus;
  readonly reasonForVisit: string | null;
}

export interface ReportStatusTotal {
  readonly status: AppointmentStatus;
  readonly count: number;
}

/** Reporte de citas (GET /api/doctors/me/appointment-reports). */
export interface AppointmentReport {
  /** Total por estado sobre todo el reporte, siempre con los cinco estados. */
  readonly totals: readonly ReportStatusTotal[];
  readonly items: readonly ReportRow[];
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalCount: number;
  /** Aviso de la API cuando el reporte no tiene datos. */
  readonly message?: string;
}
