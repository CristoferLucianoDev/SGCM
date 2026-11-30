import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { dayInstant, formatShortDate } from '../../../core/time/business-time';
import { ToastService } from '../../../core/ui/toast.service';
import { formatClock, parseId } from '../../../shared/format/format';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import { backendMaxLength, backendRequired, fieldError } from '../../acceso/auth-form';
import { isAppointmentStatus, STATUS_OPTIONS, toUiStatus } from '../../paciente/appointment-status';
import { DoctorProfileApiService } from '../profile/doctor-profile-api.service';
import {
  criteriaOf, isReportSortField, isReportType, ReportParams, readReportView, REPORT_DIRECTION_OPTIONS,
  REPORT_SORT_OPTIONS, REPORT_TYPE_OPTIONS, sameCriteria, toQueryParams,
} from './report-filters';
import { REPORT_FIELDS, REPORT_RULES } from './reports-errors';
import { REPORT_PAGE_SIZE, ReportsApiService } from './reports-api.service';
import { ReportCriteria, ReportFormat, ReportQuery } from './reports.models';

type ReportField = 'type' | 'from' | 'to' | 'status' | 'specialtyId' | 'patientName' | 'sortBy' | 'sortDirection';

const SERVER_ERROR_FROM = 500;

/** Formatos de descarga con la etiqueta de su botón. */
const EXPORT_FORMATS: readonly { readonly format: ReportFormat; readonly label: string }[] = [
  { format: 'pdf', label: 'PDF' },
  { format: 'xlsx', label: 'Excel' },
  { format: 'docx', label: 'Word' },
];

/** La fecha final no puede ser anterior a la inicial: la misma regla de forma que aplica el backend. */
function toNotBeforeFrom(control: AbstractControl): ValidationErrors | null {
  const from = control.parent?.get('from')?.value as string | undefined;
  const to = control.value as string;
  return from !== undefined && from !== '' && to !== '' && to < from ? { backend: REPORT_RULES.invalidDateRange } : null;
}

/**
 * Reportes de citas del médico con filtros, orden y paginación. Todo vive en los query params de la URL (tipo,
 * fechas, filtros, orden y página), así un reporte se puede recargar y compartir. Se exporta en PDF, Excel o Word.
 */
@Component({
  selector: 'app-reports',
  imports: [ReactiveFormsModule, Pagination, StatusBadge, SkeletonTable, LoadingButton],
  templateUrl: './reports.html',
  styleUrl: './reports.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsPage {
  private readonly router = inject(Router);
  private readonly api = inject(ReportsApiService);
  private readonly profileApi = inject(DoctorProfileApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);

  /** Query params de la URL, enlazados por `withComponentInputBinding`. */
  readonly tipo = input<string | undefined>();
  readonly desde = input<string | undefined>();
  readonly hasta = input<string | undefined>();
  readonly estado = input<string | undefined>();
  readonly especialidad = input<string | undefined>();
  readonly buscar = input<string | undefined>();
  readonly ordenar = input<string | undefined>();
  readonly sentido = input<string | undefined>();
  readonly pagina = input<string | undefined>();

  protected readonly typeOptions = REPORT_TYPE_OPTIONS;
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly sortOptions = REPORT_SORT_OPTIONS;
  protected readonly directionOptions = REPORT_DIRECTION_OPTIONS;
  protected readonly exportFormats = EXPORT_FORMATS;
  protected readonly pageSize = REPORT_PAGE_SIZE;
  protected readonly toUiStatus = toUiStatus;
  protected readonly formatClock = formatClock;
  protected readonly formatDate = (key: string): string => formatShortDate(dayInstant(key));

  /** Lo que dice la URL; cada parámetro inválido o ausente cae en su valor por defecto. */
  protected readonly view = computed(() =>
    readReportView({
      tipo: this.tipo(), desde: this.desde(), hasta: this.hasta(), estado: this.estado(), especialidad: this.especialidad(),
      buscar: this.buscar(), ordenar: this.ordenar(), sentido: this.sentido(), pagina: this.pagina(),
    } satisfies ReportParams),
  );
  /** Criterios aplicados; `null` mientras la URL no trae el rango de fechas. */
  protected readonly applied = computed(() => criteriaOf(this.view()));
  private readonly query = computed<ReportQuery | undefined>(() => {
    const criteria = this.applied();
    return criteria === null ? undefined : { ...criteria, pageNumber: this.view().pageNumber };
  });

  protected readonly results = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.get(params),
  });
  private readonly kept = keepLastValue(this.results, (error) =>
    this.toasts.show('error', 'No pudimos actualizar el reporte', this.apiErrors.from(error).message),
  );
  protected readonly report = this.kept.data;
  protected readonly loading = this.kept.initialLoading;
  /** Un fallo de conexión pide reintentar; los errores de la API se muestran en el campo o arriba del formulario. */
  protected readonly problem = computed(() => {
    const error = this.kept.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM ? apiError.message : null;
  });

  protected readonly profile = rxResource({ stream: () => this.profileApi.get() });
  protected readonly specialtyOptions = computed(() => (this.profile.hasValue() ? this.profile.value().specialties : []));

  protected readonly form = new FormGroup({
    type: new FormControl('all', { nonNullable: true }),
    from: new FormControl('', { nonNullable: true, validators: [backendRequired(REPORT_RULES.dateRangeRequired)] }),
    to: new FormControl('', { nonNullable: true, validators: [backendRequired(REPORT_RULES.dateRangeRequired), toNotBeforeFrom] }),
    status: new FormControl('', { nonNullable: true }),
    specialtyId: new FormControl('', { nonNullable: true }),
    patientName: new FormControl('', {
      nonNullable: true,
      validators: [backendMaxLength(REPORT_RULES.patientNameMax, REPORT_RULES.patientNameTooLong)],
    }),
    sortBy: new FormControl('date', { nonNullable: true }),
    sortDirection: new FormControl('ascending', { nonNullable: true }),
  });
  /** Formato que se está descargando; mientras tanto ningún botón de descarga acepta otro clic. */
  protected readonly exporting = signal<ReportFormat | null>(null);
  private readonly errors = new ServerErrors(REPORT_FIELDS);
  protected readonly topError = this.errors.topError;

  protected readonly title = computed(() => {
    const criteria = this.applied();
    if (criteria === null) {
      return '';
    }
    const type = REPORT_TYPE_OPTIONS.find((option) => option.value === criteria.type)?.label ?? '';
    return `${type}, ${this.formatDate(criteria.from)} al ${this.formatDate(criteria.to)}`;
  });

  constructor() {
    // El formulario muestra siempre lo que dice la URL: así el botón Atrás y los enlaces compartidos lo rellenan.
    effect(() => {
      const view = this.view();
      untracked(() => {
        this.errors.clear();
        this.form.reset({
          type: view.type,
          from: view.from ?? '',
          to: view.to ?? '',
          status: view.criteria.status ?? '',
          specialtyId: view.criteria.specialtyId === null ? '' : String(view.criteria.specialtyId),
          patientName: view.criteria.patientName,
          sortBy: view.criteria.sortBy,
          sortDirection: view.criteria.sortDirection,
        });
      });
    });
    // Un error de la API sobre los criterios (fechas invertidas, filtro inválido) va en su campo o arriba del formulario.
    effect(() => {
      const error = this.kept.blockingError();
      untracked(() => {
        if (error !== undefined && this.problem() === null) {
          this.errors.show(this.apiErrors.from(error));
        }
      });
    });
    this.form.controls.from.valueChanges.subscribe(() => this.form.controls.to.updateValueAndValidity());
    for (const [name, control] of Object.entries<AbstractControl>(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
  }

  protected err(name: ReportField): string | null {
    return this.errors.forField(name) ?? fieldError(this.form.controls[name]);
  }

  /** Aplica el formulario a la URL. Con los mismos criterios conserva la página y vuelve a pedir el reporte. */
  protected generate(event: Event): void {
    event.preventDefault();
    this.errors.clear();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const criteria = this.formCriteria();
    const current = this.applied();
    const unchanged = current !== null && sameCriteria(current, criteria);
    if (unchanged) {
      this.results.reload();
      return;
    }
    void this.router.navigate([], { queryParams: toQueryParams(criteria, 1) });
  }

  protected goToPage(page: number): void {
    const criteria = this.applied();
    if (criteria !== null) {
      void this.router.navigate([], { queryParams: toQueryParams(criteria, page) });
    }
  }

  /** Descarga el reporte aplicado en pantalla; un segundo clic mientras se descarga no hace nada. */
  protected async export(format: ReportFormat): Promise<void> {
    const criteria = this.applied();
    if (criteria === null || this.exporting() !== null) {
      return;
    }
    this.exporting.set(format);
    try {
      const file = await firstValueFrom(this.api.exportFile(criteria, format));
      this.api.save(file, criteria, format);
      this.toasts.show('success', 'Reporte descargado', 'El archivo ya está en tu dispositivo.');
    } catch (error: unknown) {
      this.toasts.show('error', 'No pudimos descargar el reporte', this.apiErrors.from(error).message);
    } finally {
      this.exporting.set(null);
    }
  }

  private formCriteria(): ReportCriteria {
    const value = this.form.getRawValue();
    return {
      type: isReportType(value.type) ? value.type : 'all',
      from: value.from,
      to: value.to,
      status: isAppointmentStatus(value.status) ? value.status : null,
      patientName: value.patientName,
      specialtyId: parseId(value.specialtyId),
      sortBy: isReportSortField(value.sortBy) ? value.sortBy : 'date',
      sortDirection: value.sortDirection === 'descending' ? 'descending' : 'ascending',
    };
  }
}
