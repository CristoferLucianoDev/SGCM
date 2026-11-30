import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Anchos alternados para que las líneas de carga no se vean como una cuadrícula perfecta. */
const ROW_WIDTHS: readonly (readonly [string, string])[] = [
  ['7rem', '11rem'], ['9rem', '13rem'], ['6rem', '9rem'], ['8rem', '12rem'],
];

/** Forma del contenido mientras llegan los datos: filas con o sin avatar. */
@Component({
  selector: 'app-skeleton-rows',
  templateUrl: './skeleton-rows.html',
  styleUrl: './skeleton.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class SkeletonRows {
  readonly count = input(3);
  readonly avatar = input(true);

  protected readonly rows = computed(() =>
    Array.from({ length: this.count() }, (_, index) => ROW_WIDTHS[index % ROW_WIDTHS.length]),
  );
}

/** Filas fantasma para el cuerpo de una tabla. Se usa dentro de un `<tbody>`. */
@Component({
  selector: 'tbody[appSkeletonTable]',
  templateUrl: './skeleton-table.html',
  styleUrl: './skeleton.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class SkeletonTable {
  readonly columns = input(5);
  readonly rows = input(5);

  protected readonly rowList = computed(() => Array.from({ length: this.rows() }, (_, index) => index));
  protected readonly columnList = computed(() =>
    Array.from({ length: this.columns() }, (_, index) => (index % 2 ? '70%' : '85%')),
  );
}
