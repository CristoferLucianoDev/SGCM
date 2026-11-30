import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { formatShortDate, formatTimeRange } from '../../../core/time/business-time';
import { createMinuteClock } from '../../../core/time/minute-clock';
import { ToastService } from '../../../core/ui/toast.service';
import { parseId } from '../../../shared/format/format';
import { debouncedSearch } from '../../../shared/forms/debounced-search';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import { toUiStatus } from '../../paciente/appointment-status';
import { DOCTOR_APPOINTMENTS_PAGE_SIZE, DoctorAppointmentsApiService } from '../doctor-appointments-api.service';
import { isLiveNow } from '../doctor-agenda';
import { DoctorAppointment, DoctorAppointmentsQuery, DoctorSort } from '../medico.models';
import { DoctorAppointmentPanel } from './doctor-appointment-panel';
import {
  DOCTOR_ORDER_OPTIONS, DOCTOR_STATUS_OPTIONS, DoctorStatusFilter, isDoctorStatusFilter, statusesOf,
} from './doctor-list-filters';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const SERVER_ERROR_FROM = 500;
const SEARCH_DELAY_MS = 400;

type QueryParams = Record<string, string | number | null>;

/** Filtros, orden y página tal como los dice la URL. */
interface ListView {
  readonly filter: DoctorStatusFilter | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly patientName: string;
  readonly sort: DoctorSort;
  readonly pageNumber: number;
}

/**
 * Citas del médico con filtros, orden y paginación. Todo vive en los query params de la URL (estado, fechas, paciente,
 * orden, página y cita abierta), así una vista se puede recargar y compartir.
 */
@Component({
  selector: 'app-doctor-appointments',
  imports: [Pagination, StatusBadge, SkeletonTable, DoctorAppointmentPanel],
  templateUrl: './appointments.html',
  styleUrl: './appointments.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorAppointmentsPage {
  private readonly router = inject(Router);
  private readonly api = inject(DoctorAppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  /** Query params de la URL, enlazados por `withComponentInputBinding`. */
  readonly estado = input<string | undefined>();
  readonly desde = input<string | undefined>();
  readonly hasta = input<string | undefined>();
  readonly buscar = input<string | undefined>();
  readonly orden = input<string | undefined>();
  readonly pagina = input<string | undefined>();
  readonly cita = input<string | undefined>();

  protected readonly statusOptions = DOCTOR_STATUS_OPTIONS;
  protected readonly orderOptions = DOCTOR_ORDER_OPTIONS;
  protected readonly pageSize = DOCTOR_APPOINTMENTS_PAGE_SIZE;
  protected readonly toUiStatus = toUiStatus;
  protected readonly formatDate = formatShortDate;
  protected readonly formatTimes = formatTimeRange;
  private readonly now = createMinuteClock(inject(DestroyRef));

  /** Filtro de estado de la URL; uno que no es de la lista se ignora. */
  protected readonly statusFilter = computed<DoctorStatusFilter | null>(() => {
    const value = this.estado();
    return isDoctorStatusFilter(value) ? value : null;
  });
  /** Lo que dice la URL; cada parámetro inválido o ausente cae en su valor por defecto. */
  protected readonly view = computed<ListView>(() => ({
    filter: this.statusFilter(),
    from: validDate(this.desde()),
    to: validDate(this.hasta()),
    patientName: this.buscar() ?? '',
    sort: this.orden() === 'descending' ? 'descending' : 'ascending',
    pageNumber: parseId(this.pagina()) ?? 1,
  }));
  protected readonly query = computed<DoctorAppointmentsQuery>(() => {
    const { filter, ...rest } = this.view();
    return { ...rest, statuses: statusesOf(filter) };
  });
  protected readonly openId = computed(() => parseId(this.cita()));

  protected readonly results = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.list(params),
  });
  private readonly kept = keepLastValue(this.results, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tus citas', this.apiErrors.from(error).message),
  );
  protected readonly data = this.kept.data;
  protected readonly initialLoading = this.kept.initialLoading;
  /** Un 400 del filtro (por ejemplo, fechas invertidas) se muestra como aviso; un fallo de conexión pide reintentar. */
  protected readonly problem = computed(() => {
    const error = this.kept.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });
  protected readonly hasFilters = computed(() => {
    const view = this.view();
    return view.filter !== null || view.from !== null || view.to !== null || view.patientName !== '' || view.sort !== 'ascending';
  });

  /** Aplica la búsqueda por paciente tras una pausa, y solo si cambió, para no repetir la consulta ni volver a la página 1. */
  protected readonly searchPatient = debouncedSearch(
    inject(DestroyRef), SEARCH_DELAY_MS, () => this.view().patientName,
    (value) => void this.router.navigate([], { queryParams: this.params({ ...this.view(), patientName: value, pageNumber: 1 }) }),
  );

  protected isLive(row: DoctorAppointment): boolean {
    return isLiveNow(row, this.now());
  }

  protected setStatus(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.apply({ filter: isDoctorStatusFilter(value) ? value : null });
  }

  protected setFrom(event: Event): void {
    this.apply({ from: validDate((event.target as HTMLInputElement).value) });
  }

  protected setTo(event: Event): void {
    this.apply({ to: validDate((event.target as HTMLInputElement).value) });
  }

  protected setSort(event: Event): void {
    this.apply({ sort: (event.target as HTMLSelectElement).value === 'descending' ? 'descending' : 'ascending' });
  }

  protected onSearchInput(event: Event): void {
    this.searchPatient((event.target as HTMLInputElement).value);
  }

  protected clearFilters(): void {
    void this.router.navigate([], { queryParams: {} });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], { queryParams: this.params({ ...this.view(), pageNumber: page }, this.openId()) });
  }

  protected open(id: number): void {
    void this.router.navigate([], { queryParams: this.params(this.view(), id) });
  }

  protected closePanel(): void {
    void this.router.navigate([], { queryParams: this.params(this.view()) });
  }

  /** Cambia un filtro y vuelve a la primera página; el panel abierto se cierra porque el listado cambió. */
  private apply(change: Partial<Omit<ListView, 'pageNumber' | 'patientName'>>): void {
    void this.router.navigate([], { queryParams: this.params({ ...this.view(), ...change, pageNumber: 1 }) });
  }

  private params(view: ListView, appointmentId: number | null = null): QueryParams {
    return {
      estado: view.filter,
      desde: view.from,
      hasta: view.to,
      buscar: view.patientName === '' ? null : view.patientName,
      orden: view.sort === 'descending' ? 'descending' : null,
      pagina: view.pageNumber > 1 ? view.pageNumber : null,
      cita: appointmentId,
    };
  }
}

function validDate(value: string | undefined): string | null {
  return value !== undefined && DATE_KEY.test(value) ? value : null;
}
