import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { formatShortDate, formatTimeRange } from '../../../core/time/business-time';
import { ToastService } from '../../../core/ui/toast.service';
import { parseId } from '../../../shared/format/format';
import { debouncedSearch } from '../../../shared/forms/debounced-search';
import { HistoryTimeline } from '../../../shared/history-timeline/history-timeline';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import { toUiStatus } from '../../paciente/appointment-status';
import { toTimelineEntry } from '../../paciente/history/history';
import { DoctorAppointmentPanel } from '../appointments/doctor-appointment-panel';
import { DOCTOR_APPOINTMENTS_PAGE_SIZE, DoctorAppointmentsApiService } from '../doctor-appointments-api.service';
import { DoctorAppointmentsQuery } from '../medico.models';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const SERVER_ERROR_FROM = 500;
const SEARCH_DELAY_MS = 400;
/** Los nombres de la URL no pasan de este largo: es solo el título de la vista. */
const MAX_NAME_LENGTH = 120;

type QueryParams = Record<string, string | number | null>;

/** Lo que dicen la URL: filtros de la lista, paciente cuyo historial se ve y cita abierta. */
interface HistoryView {
  readonly from: string | null;
  readonly to: string | null;
  readonly patientName: string;
  readonly pageNumber: number;
  readonly patientId: number | null;
  readonly patientLabel: string;
}

/**
 * Historial del médico: sus consultas completadas, de la más reciente a la más antigua, y el historial clínico del
 * paciente elegido. Desde cada consulta se abre su detalle (con registro clínico y recordatorios). El estado vive en
 * los query params de la URL.
 */
@Component({
  selector: 'app-patient-history-doctor',
  imports: [HistoryTimeline, Pagination, StatusBadge, SkeletonTable, DoctorAppointmentPanel],
  templateUrl: './patient-history.html',
  styleUrl: './patient-history.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorPatientHistoryPage {
  private readonly router = inject(Router);
  private readonly api = inject(DoctorAppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  /** Query params de la URL, enlazados por `withComponentInputBinding`. */
  readonly desde = input<string | undefined>();
  readonly hasta = input<string | undefined>();
  readonly buscar = input<string | undefined>();
  readonly pagina = input<string | undefined>();
  readonly paciente = input<string | undefined>();
  readonly nombre = input<string | undefined>();
  readonly cita = input<string | undefined>();

  protected readonly pageSize = DOCTOR_APPOINTMENTS_PAGE_SIZE;
  protected readonly toUiStatus = toUiStatus;
  protected readonly formatDate = formatShortDate;
  protected readonly formatTimes = formatTimeRange;

  protected readonly view = computed<HistoryView>(() => ({
    from: validDate(this.desde()),
    to: validDate(this.hasta()),
    patientName: this.buscar() ?? '',
    pageNumber: parseId(this.pagina()) ?? 1,
    patientId: parseId(this.paciente()),
    patientLabel: (this.nombre() ?? '').slice(0, MAX_NAME_LENGTH),
  }));
  protected readonly query = computed<DoctorAppointmentsQuery>(() => {
    const { from, to, patientName, pageNumber } = this.view();
    return { statuses: ['completed'], from, to, patientName, sort: 'descending', pageNumber };
  });
  protected readonly openId = computed(() => parseId(this.cita()));

  protected readonly completed = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.list(params),
  });
  private readonly keptCompleted = keepLastValue(this.completed, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tus consultas', this.apiErrors.from(error).message),
  );
  protected readonly data = this.keptCompleted.data;
  protected readonly initialLoading = this.keptCompleted.initialLoading;
  protected readonly problem = computed(() => {
    const error = this.keptCompleted.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });
  protected readonly hasFilters = computed(() => {
    const view = this.view();
    return view.from !== null || view.to !== null || view.patientName !== '';
  });

  /** Historial clínico del paciente elegido; la API responde 403 si el médico no tiene citas con él. */
  protected readonly history = rxResource({
    params: () => this.view().patientId ?? undefined,
    stream: ({ params }) => this.api.patientHistory(params),
  });
  private readonly keptHistory = keepLastValue(this.history, (error) =>
    this.toasts.show('error', 'No pudimos actualizar el historial', this.apiErrors.from(error).message),
  );
  protected readonly entries = computed(() => (this.keptHistory.data()?.entries ?? []).map(toTimelineEntry));
  protected readonly historyLoading = this.keptHistory.initialLoading;
  protected readonly historyProblem = computed(() => {
    const error = this.keptHistory.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });
  protected readonly historyTitle = computed(() => {
    const label = this.view().patientLabel;
    return label === '' ? 'Historial del paciente' : `Historial de ${label}`;
  });

  /** Aplica la búsqueda por paciente tras una pausa, y solo si cambió, para no repetir la consulta ni volver a la página 1. */
  protected readonly searchPatient = debouncedSearch(
    inject(DestroyRef), SEARCH_DELAY_MS, () => this.view().patientName,
    (value) => this.go({ ...this.view(), patientName: value, pageNumber: 1 }),
  );

  protected onSearchInput(event: Event): void {
    this.searchPatient((event.target as HTMLInputElement).value);
  }

  protected setFrom(event: Event): void {
    this.go({ ...this.view(), from: validDate((event.target as HTMLInputElement).value), pageNumber: 1 });
  }

  protected setTo(event: Event): void {
    this.go({ ...this.view(), to: validDate((event.target as HTMLInputElement).value), pageNumber: 1 });
  }

  protected clearFilters(): void {
    this.go({ ...this.view(), from: null, to: null, patientName: '', pageNumber: 1 });
  }

  protected goToPage(page: number): void {
    this.go({ ...this.view(), pageNumber: page }, this.openId());
  }

  protected open(id: number): void {
    this.go(this.view(), id);
  }

  protected closePanel(): void {
    this.go(this.view());
  }

  protected showHistory(patientId: number, patientName: string): void {
    this.go({ ...this.view(), patientId, patientLabel: patientName });
  }

  protected closeHistory(): void {
    this.go({ ...this.view(), patientId: null, patientLabel: '' });
  }

  private go(view: HistoryView, appointmentId: number | null = null): void {
    const queryParams: QueryParams = {
      desde: view.from,
      hasta: view.to,
      buscar: view.patientName === '' ? null : view.patientName,
      pagina: view.pageNumber > 1 ? view.pageNumber : null,
      paciente: view.patientId,
      nombre: view.patientId === null || view.patientLabel === '' ? null : view.patientLabel,
      cita: appointmentId,
    };
    void this.router.navigate([], { queryParams });
  }
}

function validDate(value: string | undefined): string | null {
  return value !== undefined && DATE_KEY.test(value) ? value : null;
}
