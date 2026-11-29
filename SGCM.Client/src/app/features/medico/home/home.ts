import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { AppointmentDetail } from '../../../shared/appointment-drawer/appointment-detail';
import { AppointmentDrawer } from '../../../shared/appointment-drawer/appointment-drawer';
import { CalendarPanel } from '../../../shared/calendar-panel/calendar-panel';
import { PresetConfirmService } from '../../../shared/mock/preset-confirm.service';
import {
  DAY_LABEL, NOW_HOUR, NOW_LABEL, TODAY_LONG, WEEK_DAYS, WEEK_LABEL,
} from '../../../shared/mock/week.mock';
import { DOCTOR_AVAILABILITY, DOCTOR_EVENTS, DOCTOR_GREETING, PENDING_REQUESTS } from './home.mock';

/** Agenda del médico: calendario de la semana y solicitudes pendientes de respuesta. */
@Component({
  selector: 'app-doctor-home',
  imports: [RouterLink, CalendarPanel, AppointmentDrawer],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorHomePage {
  private readonly toasts = inject(ToastService);
  private readonly presets = inject(PresetConfirmService);

  protected readonly greeting = DOCTOR_GREETING;
  protected readonly days = WEEK_DAYS;
  protected readonly events = DOCTOR_EVENTS;
  protected readonly availability = DOCTOR_AVAILABILITY;
  protected readonly requests = PENDING_REQUESTS;
  protected readonly weekLabel = WEEK_LABEL;
  protected readonly dayLabel = DAY_LABEL;
  protected readonly todayLong = TODAY_LONG;
  protected readonly nowHour = NOW_HOUR;
  protected readonly nowLabel = NOW_LABEL;
  protected readonly loading = signal(false);
  protected readonly selected = signal<AppointmentDetail | null>(null);

  protected confirm(): void {
    this.toasts.show('success', 'Cita confirmada', 'Le enviamos un correo al paciente.');
  }

  protected reject(): void {
    void this.presets.run('reject');
  }
}
