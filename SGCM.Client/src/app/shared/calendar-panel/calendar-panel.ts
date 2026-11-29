import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AppointmentDetail } from '../appointment-drawer/appointment-detail';
import { Legend } from '../legend/legend';
import { Segmented, SegmentedOption } from '../segmented/segmented';
import { APPOINTMENT_STATUS } from '../status/appointment-status';
import {
  CALENDAR_FIRST_HOUR, CALENDAR_HOURS, CalendarAvailability, CalendarDay, CalendarEvent, CalendarMode,
  formatHour,
} from './calendar.models';

const MODE_OPTIONS: readonly SegmentedOption<CalendarMode>[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
];

/** Calendario semanal o diario con barra de navegación, cuadrícula de horas y leyenda de estados. */
@Component({
  selector: 'app-calendar-panel',
  imports: [Segmented, Legend],
  templateUrl: './calendar-panel.html',
  styleUrl: './calendar-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPanel {
  readonly days = input.required<readonly CalendarDay[]>();
  readonly events = input.required<readonly CalendarEvent[]>();
  readonly availability = input<readonly CalendarAvailability[]>([]);
  readonly weekLabel = input.required<string>();
  readonly dayLabel = input.required<string>();
  /** Hora decimal actual para la línea roja de "ahora"; `null` la oculta. */
  readonly nowHour = input<number | null>(null);
  readonly nowLabel = input('');
  /** Cantidad de días (contando desde el lunes) que todavía no admiten agendar. */
  readonly lockBefore = input<number | null>(null);
  readonly lockNote = input('');
  /** Muestra la forma de las citas mientras llegan los datos. */
  readonly loading = input(false);
  /** Solo el médico ve la etiqueta "En consulta" en la cita en curso. */
  readonly showLive = input(false);

  /** -1 semana anterior, 0 hoy, 1 semana siguiente. */
  readonly navigate = output<-1 | 0 | 1>();
  readonly eventSelected = output<AppointmentDetail>();

  protected readonly mode = signal<CalendarMode>('week');
  protected readonly modeOptions = MODE_OPTIONS;
  protected readonly hourLabels = Array.from({ length: CALENDAR_HOURS - 1 }, (_, index) => ({
    index: index + 1,
    text: `${CALENDAR_FIRST_HOUR + index + 1}:00`,
  }));
  protected readonly rangeLabel = computed(() => (this.mode() === 'day' ? this.dayLabel() : this.weekLabel()));
  protected readonly legendStatuses = computed(() => this.events().map((event) => event.detail.status));
  protected readonly firstHour = CALENDAR_FIRST_HOUR;

  protected eventsOf(day: number): readonly CalendarEvent[] {
    return this.events().filter((event) => event.day === day);
  }

  protected availabilityOf(day: number): readonly CalendarAvailability[] {
    return this.availability().filter((block) => block.day === day);
  }

  protected isLocked(day: number): boolean {
    const limit = this.lockBefore();
    return limit !== null && day > 0 && day < limit;
  }

  protected isLockNote(day: number): boolean {
    const limit = this.lockBefore();
    return limit !== null && this.isLocked(day) && day === limit - 1;
  }

  protected timeRange(event: CalendarEvent): string {
    return `${formatHour(event.start)} a ${formatHour(event.start + event.duration)}`;
  }

  protected isLive(event: CalendarEvent): boolean {
    return this.showLive() && event.detail.live;
  }

  protected statusClass(event: CalendarEvent): string {
    return APPOINTMENT_STATUS[event.detail.status].cssClass;
  }

  protected eventLabel(event: CalendarEvent): string {
    const status = APPOINTMENT_STATUS[event.detail.status].label;
    return `${event.detail.title}, ${event.detail.specialty}, ${this.timeRange(event)}, ${status}`;
  }
}
