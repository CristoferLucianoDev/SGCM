import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PresetConfirmService } from '../../../shared/mock/preset-confirm.service';
import { SkeletonTable } from '../../../shared/skeleton/skeleton';
import { CLOSE_BLOCK_MOCK, WEEK_BLOCKS, WEEKLY_SCHEDULES } from './availability.mock';

/** Disponibilidad del médico: horario semanal recurrente, bloques de la semana y cierre de un bloque. */
@Component({
  selector: 'app-availability',
  imports: [SkeletonTable],
  templateUrl: './availability.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvailabilityPage {
  private readonly presets = inject(PresetConfirmService);

  protected readonly schedules = WEEKLY_SCHEDULES;
  protected readonly blocks = WEEK_BLOCKS;
  protected readonly closing = CLOSE_BLOCK_MOCK;
  protected readonly loading = signal(false);

  protected closeBlock(): void {
    void this.presets.run('close-block');
  }
}
