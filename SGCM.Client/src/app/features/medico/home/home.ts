import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import {
  addDays, formatLongDate, formatShortDate, formatTimeRange, mondayOf, weekdayIndex, weekRangeLabel,
} from '../../../core/time/business-time';
import { createMinuteClock } from '../../../core/time/minute-clock';
import { ToastService } from '../../../core/ui/toast.service';
import { CalendarPanel } from '../../../shared/calendar-panel/calendar-panel';
import { CalendarMode } from '../../../shared/calendar-panel/calendar.models';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { DoctorAppointmentPanel } from '../appointments/doctor-appointment-panel';
import {
  buildWeek, gridRange, nowDecimalHour, todayKey, toCalendarEvents,
} from '../doctor-agenda';
import { DoctorAppointmentsApiService } from '../doctor-appointments-api.service';

const DAYS_PER_WEEK = 7;
/** Pantallas más angostas que esto muestran un solo día, con navegación de día en día. */
const NARROW_QUERY = '(max-width: 700px)';
/** Cuántas solicitudes pendientes se listan al lado; el resto se ve en Citas. */
const PENDING_SHOWN = 5;
const SERVER_ERROR_FROM = 500;

/** Agenda del médico: calendario de la semana o del día y las solicitudes pendientes de respuesta. */
@Component({
  selector: 'app-doctor-home',
  imports: [RouterLink, CalendarPanel, DoctorAppointmentPanel, SkeletonRows],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorHomePage {
  private readonly api = inject(DoctorAppointmentsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly now = createMinuteClock(inject(DestroyRef));

  protected readonly formatDate = formatShortDate;
  protected readonly formatTimes = formatTimeRange;
  protected readonly mode = signal<CalendarMode>('week');
  protected readonly narrow = signal(false);
  /** Día que se está mirando; la semana visible es la que lo contiene. */
  protected readonly anchor = signal(todayKey(Date.now()));
  protected readonly selectedId = signal<number | null>(null);

  protected readonly today = computed(() => todayKey(this.now()));
  protected readonly todayLong = computed(() => formatLongDate(new Date(this.now())));
  protected readonly monday = computed(() => mondayOf(this.anchor()));
  protected readonly days = computed(() => buildWeek(this.monday(), this.today()));
  protected readonly focusDay = computed(() => weekdayIndex(this.anchor()));
  protected readonly weekLabel = computed(() => weekRangeLabel(this.monday(), addDays(this.monday(), DAYS_PER_WEEK - 1)));
  protected readonly dayLabel = computed(() => formatLongDate(`${this.anchor()}T12:00:00Z`));
  protected readonly isDayView = computed(() => this.narrow() || this.mode() === 'day');
  protected readonly nowHour = computed(() => nowDecimalHour(this.now()));

  protected readonly profile = rxResource({ stream: () => this.api.profile() });
  protected readonly greeting = computed(() => {
    if (!this.profile.hasValue()) {
      return 'Tu agenda';
    }
    const { firstName, lastName } = this.profile.value();
    return `Agenda de ${firstName} ${lastName}`;
  });

  protected readonly calendar = rxResource({
    params: () => this.monday(),
    stream: ({ params }) => this.api.calendar(params, addDays(params, DAYS_PER_WEEK - 1)),
  });
  private readonly keptCalendar = keepLastValue(this.calendar, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tu agenda', this.apiErrors.from(error).message),
  );
  protected readonly events = computed(() => toCalendarEvents(this.keptCalendar.data() ?? [], this.days(), this.now()));
  protected readonly range = computed(() => gridRange(this.events()));
  protected readonly calendarLoading = this.keptCalendar.initialLoading;
  protected readonly calendarProblem = computed(() => {
    const error = this.keptCalendar.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });

  protected readonly pending = rxResource({
    stream: () => this.api.list({
      statuses: ['pending'], from: null, to: null, patientName: '', sort: 'ascending', pageNumber: 1, pageSize: PENDING_SHOWN,
    }),
  });
  private readonly keptPending = keepLastValue(this.pending, (error) =>
    this.toasts.show('error', 'No pudimos actualizar las solicitudes', this.apiErrors.from(error).message),
  );
  protected readonly pendingPage = this.keptPending.data;
  protected readonly pendingLoading = this.keptPending.initialLoading;
  protected readonly pendingProblem = computed(() => {
    const error = this.keptPending.blockingError();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });

  constructor() {
    if (typeof window.matchMedia === 'function') {
      const query = window.matchMedia(NARROW_QUERY);
      this.narrow.set(query.matches);
      const listener = (event: MediaQueryListEvent): void => this.narrow.set(event.matches);
      query.addEventListener('change', listener);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
    }
  }

  /** Mueve la vista una semana o un día, según lo que se esté viendo; 0 vuelve a hoy. */
  protected navigate(direction: -1 | 0 | 1): void {
    if (direction === 0) {
      this.anchor.set(this.today());
      return;
    }
    const step = this.isDayView() ? 1 : DAYS_PER_WEEK;
    this.anchor.update((current) => addDays(current, direction * step));
  }

  /** Una cita cambió: el calendario y las solicitudes se vuelven a pedir. */
  protected refresh(): void {
    this.calendar.reload();
    this.pending.reload();
  }
}
