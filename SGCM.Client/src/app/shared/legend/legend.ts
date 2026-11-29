import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { APPOINTMENT_STATUS, AppointmentStatus } from '../status/appointment-status';

/**
 * Leyenda de colores. Solo explica los estados que aparecen en la semana visible; lo que ya tiene
 * su propia etiqueta en el calendario (en consulta, bloque cerrado) no se repite aquí.
 */
@Component({
  selector: 'app-legend',
  templateUrl: './legend.html',
  styleUrl: './legend.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Legend {
  readonly statuses = input.required<readonly AppointmentStatus[]>();

  protected readonly entries = computed(() => {
    const present = new Set(this.statuses());
    return (Object.keys(APPOINTMENT_STATUS) as AppointmentStatus[])
      .filter((key) => present.has(key))
      .map((key) => APPOINTMENT_STATUS[key]);
  });
}
