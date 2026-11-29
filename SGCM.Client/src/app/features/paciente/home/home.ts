import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppointmentDetail } from '../../../shared/appointment-drawer/appointment-detail';
import { AppointmentDrawer } from '../../../shared/appointment-drawer/appointment-drawer';
import { CalendarPanel } from '../../../shared/calendar-panel/calendar-panel';
import { DAY_LABEL, TODAY_LONG, WEEK_DAYS, WEEK_LABEL } from '../../../shared/mock/week.mock';
import { LOCK_BEFORE_DAY, LOCK_NOTE, NEXT_APPOINTMENT, PATIENT_EVENTS, PATIENT_SUMMARY } from './home.mock';

/** Inicio del paciente: calendario de la semana, resumen del perfil y próxima cita. */
@Component({
  selector: 'app-patient-home',
  imports: [RouterLink, CalendarPanel, AppointmentDrawer],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientHomePage {
  protected readonly days = WEEK_DAYS;
  protected readonly events = PATIENT_EVENTS;
  protected readonly weekLabel = WEEK_LABEL;
  protected readonly dayLabel = DAY_LABEL;
  protected readonly todayLong = TODAY_LONG;
  protected readonly lockBefore = LOCK_BEFORE_DAY;
  protected readonly lockNote = LOCK_NOTE;
  protected readonly summary = PATIENT_SUMMARY;
  protected readonly next = NEXT_APPOINTMENT;
  protected readonly loading = signal(false);
  protected readonly selected = signal<AppointmentDetail | null>(null);
}
