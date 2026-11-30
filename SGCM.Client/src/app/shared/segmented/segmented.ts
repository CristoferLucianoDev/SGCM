import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** Control segmentado: el indicador blanco se desliza hasta la opción elegida. */
@Component({
  selector: 'app-segmented',
  templateUrl: './segmented.html',
  styleUrl: './segmented.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[attr.aria-label]': 'label()',
    '[style.--n]': 'options().length',
    '[style.--i]': 'index()',
  },
})
export class Segmented<T extends string = string> {
  readonly options = input.required<readonly SegmentedOption<T>[]>();
  readonly label = input.required<string>();
  readonly value = model.required<T>();

  protected readonly index = computed(() =>
    Math.max(0, this.options().findIndex((option) => option.value === this.value())),
  );
}
