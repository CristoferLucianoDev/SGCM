import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { formatShortDate, formatTimeRange } from '../../../core/time/business-time';
import { ToastService } from '../../../core/ui/toast.service';
import { parseId } from '../../../shared/format/format';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import { isAppointmentStatus, STATUS_OPTIONS, toUiStatus } from '../appointment-status';
import { APPOINTMENTS_PAGE_SIZE, AppointmentsApiService } from '../appointments-api.service';
import { AppointmentsQuery } from '../paciente.models';
import { AppointmentPanel } from './appointment-panel';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const SERVER_ERROR_FROM = 500;

type QueryParams = Record<string, string | number | null>;

/**
 * Listado de citas del paciente. El estado, el rango de fechas, la página y la cita abierta viven en los
 * query params de la URL, así una vista se puede recargar y compartir.
 */
@Component({
  selector: 'app-patient-appointments',
  imports: [RouterLink, Pagination, StatusBadge, SkeletonTable, AppointmentPanel],
  templateUrl: './appointments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientAppointmentsPage {
  private readonly router = inject(Router);
  private readonly api = inject(AppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  /** Query params de la URL, enlazados por `withComponentInputBinding`. */
  readonly estado = input<string | undefined>();
  readonly desde = input<string | undefined>();
  readonly hasta = input<string | undefined>();
  readonly pagina = input<string | undefined>();
  readonly cita = input<string | undefined>();

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly pageSize = APPOINTMENTS_PAGE_SIZE;
  protected readonly toUiStatus = toUiStatus;
  protected readonly formatDate = formatShortDate;
  protected readonly formatTimes = formatTimeRange;

  protected readonly query = computed<AppointmentsQuery>(() => ({
    status: isAppointmentStatus(this.estado()) ? (this.estado() as AppointmentsQuery['status']) : null,
    from: validDate(this.desde()),
    to: validDate(this.hasta()),
    pageNumber: parseId(this.pagina()) ?? 1,
  }));
  protected readonly openId = computed(() => parseId(this.cita()));

  /** Lo que el usuario elige en el filtro; se vuelve a alinear con la URL cuando esta cambia. */
  protected readonly draftStatus = linkedSignal(() => this.query().status);
  protected readonly draftFrom = linkedSignal(() => this.query().from ?? '');
  protected readonly draftTo = linkedSignal(() => this.query().to ?? '');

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
    const query = this.query();
    return query.status !== null || query.from !== null || query.to !== null;
  });

  protected applyFilters(event: Event): void {
    event.preventDefault();
    void this.router.navigate([], {
      queryParams: this.params({ status: this.draftStatus(), from: this.draftFrom() || null, to: this.draftTo() || null, pageNumber: 1 }),
    });
  }

  protected clearFilters(): void {
    void this.router.navigate([], { queryParams: {} });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], { queryParams: this.params({ ...this.query(), pageNumber: page }, this.openId()) });
  }

  protected open(id: number): void {
    void this.router.navigate([], { queryParams: this.params(this.query(), id) });
  }

  protected closePanel(): void {
    void this.router.navigate([], { queryParams: this.params(this.query()) });
  }

  protected onStatusChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.draftStatus.set(isAppointmentStatus(value) ? value : null);
  }

  protected onFromInput(event: Event): void {
    this.draftFrom.set((event.target as HTMLInputElement).value);
  }

  protected onToInput(event: Event): void {
    this.draftTo.set((event.target as HTMLInputElement).value);
  }

  private params(query: AppointmentsQuery, appointmentId: number | null = null): QueryParams {
    return {
      estado: query.status,
      desde: query.from,
      hasta: query.to,
      pagina: query.pageNumber > 1 ? query.pageNumber : null,
      cita: appointmentId,
    };
  }
}

function validDate(value: string | undefined): string | null {
  return value !== undefined && DATE_KEY.test(value) ? value : null;
}
