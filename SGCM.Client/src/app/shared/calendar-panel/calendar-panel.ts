import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { Legend } from '../legend/legend';
import { Segmented, SegmentedOption } from '../segmented/segmented';
import { APPOINTMENT_STATUS } from '../status/appointment-status';
import {
  CALENDAR_DEFAULT_FIRST_HOUR, CALENDAR_DEFAULT_HOURS, CalendarDay, CalendarEvent, CalendarMode, formatHour,
} from './calendar.models';

const MODE_OPTIONS: readonly SegmentedOption<CalendarMode>[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
];

/**
 * Calendario de la semana o de un día con barra de navegación, cuadrícula de horas y leyenda de los estados que se
 * ven. No sabe de la API: recibe los días y las citas ya ubicadas y avisa qué cita se eligió y hacia dónde se navega.
 */
@Component({
  selector: 'app-calendar-panel',
  imports: [Segmented, Legend],
  templateUrl: './calendar-panel.html',
  styleUrl: './calendar-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPanel {
  /** Los días de la semana visible; en la vista de un día se muestra solo el de `focusDay`. */
  readonly days = input.required<readonly CalendarDay[]>();
  readonly events = input.required<readonly CalendarEvent[]>();
  readonly weekLabel = input.required<string>();
  readonly dayLabel = input.required<string>();
  /** Posición, dentro de `days`, del día que se ve en la vista de un día. */
  readonly focusDay = input(0);
  readonly mode = model<CalendarMode>('week');
  /** En pantallas angostas solo cabe un día: se fuerza la vista de un día y se oculta el selector. */
  readonly compact = input(false);
  /** Hora decimal actual para la línea de "ahora"; `null` la oculta. */
  readonly nowHour = input<number | null>(null);
  readonly nowLabel = input('');
  /** Primera hora que dibuja la cuadrícula y cuántas horas abarca. */
  readonly firstHour = input(CALENDAR_DEFAULT_FIRST_HOUR);
  readonly hours = input(CALENDAR_DEFAULT_HOURS);
  /** Muestra la forma de las citas mientras llegan los datos. */
  readonly loading = input(false);
  /** Solo el médico ve la etiqueta "En consulta" en la cita en curso. */
  readonly showLive = input(false);

  /** -1 anterior, 0 hoy, 1 siguiente: una semana en la vista semanal y un día en la vista de un día. */
  readonly navigate = output<-1 | 0 | 1>();
  readonly eventSelected = output<number>();

  protected readonly modeOptions = MODE_OPTIONS;
  protected readonly effectiveMode = computed<CalendarMode>(() => (this.compact() ? 'day' : this.mode()));
  protected readonly visibleDays = computed(() => {
    const days = this.days().map((day, index) => ({ day, index }));
    return this.effectiveMode() === 'day' ? days.filter(({ index }) => index === this.focusDay()) : days;
  });
  protected readonly previousLabel = computed(() => (this.effectiveMode() === 'day' ? 'Día anterior' : 'Semana anterior'));
  protected readonly nextLabel = computed(() => (this.effectiveMode() === 'day' ? 'Día siguiente' : 'Semana siguiente'));
  protected readonly hourLabels = computed(() =>
    Array.from({ length: this.hours() - 1 }, (_, index) => ({
      index: index + 1,
      text: `${this.firstHour() + index + 1}:00`,
    })),
  );
  protected readonly rangeLabel = computed(() => (this.effectiveMode() === 'day' ? this.dayLabel() : this.weekLabel()));
  /** La leyenda solo explica los estados que se ven en pantalla. */
  protected readonly legendStatuses = computed(() => {
    const shown = new Set(this.visibleDays().map(({ index }) => index));
    return this.events().filter((event) => shown.has(event.day)).map((event) => event.status);
  });

  protected eventsOf(day: number): readonly CalendarEvent[] {
    return this.events().filter((event) => event.day === day);
  }

  protected timeRange(event: CalendarEvent): string {
    return `${formatHour(event.start)} a ${formatHour(event.start + event.duration)}`;
  }

  protected isLive(event: CalendarEvent): boolean {
    return this.showLive() && event.live;
  }

  protected statusClass(event: CalendarEvent): string {
    return APPOINTMENT_STATUS[event.status].cssClass;
  }

  protected eventLabel(event: CalendarEvent): string {
    const status = APPOINTMENT_STATUS[event.status].label;
    const live = this.isLive(event) ? ', en consulta' : '';
    return `${event.title}, ${event.specialty}, ${this.timeRange(event)}, ${status}${live}`;
  }
}
