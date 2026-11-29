import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { APPOINTMENT_STATUS, AppointmentStatus } from './appointment-status';

/** Insignia de color con el estado de una cita. */
@Component({
  selector: 'app-status-badge',
  template: '<span class="badge" [class]="style().cssClass">{{ style().label }}</span>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadge {
  readonly status = input.required<AppointmentStatus>();
  protected readonly style = computed(() => APPOINTMENT_STATUS[this.status()]);
}
