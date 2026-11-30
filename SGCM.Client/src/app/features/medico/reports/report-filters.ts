import { parseId } from '../../../shared/format/format';
import { isAppointmentStatus } from '../../paciente/appointment-status';
import { ReportCriteria, ReportSortDirection, ReportSortField, ReportType } from './reports.models';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Opciones del tipo de reporte, con las etiquetas del prototipo. */
export const REPORT_TYPE_OPTIONS: readonly { readonly value: ReportType; readonly label: string }[] = [
  { value: 'all', label: 'Todas las citas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'cancelled', label: 'Canceladas' },
  { value: 'pending', label: 'Pendientes' },
];

export const REPORT_SORT_OPTIONS: readonly { readonly value: ReportSortField; readonly label: string }[] = [
  { value: 'date', label: 'Fecha' },
  { value: 'patient', label: 'Paciente' },
  { value: 'status', label: 'Estado' },
];

export const REPORT_DIRECTION_OPTIONS: readonly { readonly value: ReportSortDirection; readonly label: string }[] = [
  { value: 'ascending', label: 'Ascendente' },
  { value: 'descending', label: 'Descendente' },
];

const TYPES: Readonly<Record<ReportType, true>> = { all: true, completed: true, cancelled: true, pending: true };
const SORT_FIELDS: Readonly<Record<ReportSortField, true>> = { date: true, patient: true, status: true };

// hasOwn y no `in`: valores como "constructor" heredados del prototipo no son opciones válidas.
export function isReportType(value: string | undefined): value is ReportType {
  return value !== undefined && Object.hasOwn(TYPES, value);
}

export function isReportSortField(value: string | undefined): value is ReportSortField {
  return value !== undefined && Object.hasOwn(SORT_FIELDS, value);
}

/** Lo que dice la URL del reporte; cada parámetro inválido o ausente cae en su valor por defecto. */
export interface ReportView {
  readonly type: ReportType;
  readonly from: string | null;
  readonly to: string | null;
  readonly criteria: Omit<ReportCriteria, 'type' | 'from' | 'to'>;
  readonly pageNumber: number;
}

/** Parámetros de la URL del reporte, tal como los enlaza el router. */
export interface ReportParams {
  readonly tipo?: string;
  readonly desde?: string;
  readonly hasta?: string;
  readonly estado?: string;
  readonly especialidad?: string;
  readonly buscar?: string;
  readonly ordenar?: string;
  readonly sentido?: string;
  readonly pagina?: string;
}

function validDate(value: string | undefined): string | null {
  return value !== undefined && DATE_KEY.test(value) ? value : null;
}

export function readReportView(params: ReportParams): ReportView {
  return {
    type: isReportType(params.tipo) ? params.tipo : 'all',
    from: validDate(params.desde),
    to: validDate(params.hasta),
    criteria: {
      status: isAppointmentStatus(params.estado) ? params.estado : null,
      patientName: params.buscar ?? '',
      specialtyId: parseId(params.especialidad),
      sortBy: isReportSortField(params.ordenar) ? params.ordenar : 'date',
      sortDirection: params.sentido === 'descending' ? 'descending' : 'ascending',
    },
    pageNumber: parseId(params.pagina) ?? 1,
  };
}

/** El reporte se genera cuando la URL trae las dos fechas; sin ellas la pantalla solo muestra el formulario. */
export function criteriaOf(view: ReportView): ReportCriteria | null {
  return view.from === null || view.to === null ? null : { type: view.type, from: view.from, to: view.to, ...view.criteria };
}

/** Query params de la URL para unos criterios y una página; lo que tiene su valor por defecto no se escribe. */
export function toQueryParams(criteria: ReportCriteria, pageNumber: number): Record<string, string | number | null> {
  return {
    tipo: criteria.type === 'all' ? null : criteria.type,
    desde: criteria.from,
    hasta: criteria.to,
    estado: criteria.status,
    especialidad: criteria.specialtyId,
    buscar: criteria.patientName.trim() === '' ? null : criteria.patientName.trim(),
    ordenar: criteria.sortBy === 'date' ? null : criteria.sortBy,
    sentido: criteria.sortDirection === 'descending' ? 'descending' : null,
    pagina: pageNumber > 1 ? pageNumber : null,
  };
}

/** `true` si dos criterios piden el mismo reporte; sirve para no volver a la primera página sin que cambie nada. */
export function sameCriteria(left: ReportCriteria, right: ReportCriteria): boolean {
  return (
    left.type === right.type && left.from === right.from && left.to === right.to && left.status === right.status &&
    left.patientName.trim() === right.patientName.trim() && left.specialtyId === right.specialtyId &&
    left.sortBy === right.sortBy && left.sortDirection === right.sortDirection
  );
}
