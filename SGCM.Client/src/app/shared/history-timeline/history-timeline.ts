import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HistoryEntry } from '../mock/history.mock';
import { SkeletonRows } from '../skeleton/skeleton';

/** Línea de tiempo del historial médico: una fila por consulta, con sus versiones anteriores. */
@Component({
  selector: 'app-history-timeline',
  imports: [SkeletonRows],
  templateUrl: './history-timeline.html',
  styleUrl: './history-timeline.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryTimeline {
  readonly entries = input.required<readonly HistoryEntry[]>();
  /** Muestra filas fantasma mientras llegan los datos. */
  readonly loading = input(false);
}
