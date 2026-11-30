import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { BlocksPanel } from './blocks-panel';
import { SeriesPanel } from './series-panel';

/** Disponibilidad del médico: horarios semanales recurrentes y los bloques que generan, con su cierre y su cambio. */
@Component({
  selector: 'app-availability',
  imports: [SeriesPanel, BlocksPanel],
  templateUrl: './availability.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvailabilityPage {
  private readonly blocks = viewChild.required(BlocksPanel);

  /** Un horario cambió y la API regeneró sus bloques: la vista de bloques los vuelve a pedir. */
  protected onSeriesChanged(): void {
    this.blocks().reload();
  }
}
