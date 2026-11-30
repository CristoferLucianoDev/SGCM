import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import {
  formatLongDate, formatShortDate, formatTimeRange, todayInBusinessZone,
} from '../../../core/time/business-time';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { StatusBadge } from '../../../shared/status/status-badge';
import { toUiStatus } from '../appointment-status';
import { AppointmentsApiService } from '../appointments-api.service';
import { PatientProfileApiService } from '../patient-profile-api.service';

/** Cuántas citas próximas se listan; las demás se ven en "Mis citas". */
const UPCOMING_SHOWN = 5;
const CLOCK_TICK_MS = 60_000;

/** Inicio del paciente: saludo, próximas citas y accesos rápidos a agendar y a sus citas. */
@Component({
  selector: 'app-patient-home',
  imports: [RouterLink, SkeletonRows, StatusBadge],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientHomePage {
  private readonly router = inject(Router);
  private readonly appointments = inject(AppointmentsApiService);
  private readonly profileApi = inject(PatientProfileApiService);
  private readonly apiErrors = inject(ApiErrorService);

  protected readonly todayLong = formatLongDate(new Date());
  protected readonly toUiStatus = toUiStatus;
  protected readonly formatDate = formatShortDate;
  protected readonly formatTimes = formatTimeRange;

  /** Reloj que avanza cada minuto: una cita que termina deja de aparecer sin recargar la página. */
  private readonly now = signal(Date.now());

  protected readonly profile = rxResource({ stream: () => this.profileApi.get() });
  protected readonly upcoming = rxResource({ stream: () => this.appointments.upcoming(todayInBusinessZone()) });

  protected readonly profileError = computed(() => {
    const error = this.profile.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  protected readonly upcomingError = computed(() => {
    const error = this.upcoming.error();
    return error === undefined ? null : this.apiErrors.from(error).message;
  });
  /** Las que todavía no terminaron: una cita de hoy que ya pasó no es próxima. */
  protected readonly next = computed(() => {
    if (!this.upcoming.hasValue()) {
      return [];
    }
    const now = this.now();
    return this.upcoming.value().filter((item) => new Date(item.endsAt).getTime() > now).slice(0, UPCOMING_SHOWN);
  });
  protected readonly first = computed(() => this.next()[0]);

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), CLOCK_TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected openAppointment(id: number): void {
    void this.router.navigate(['/citas'], { queryParams: { cita: id } });
  }
}
