import { ChangeDetectionStrategy, Component, computed, effect, input, model } from '@angular/core';

/** Con hasta esta cantidad de páginas se muestran todas; con más, se abrevia con puntos suspensivos. */
const PAGES_SHOWN_ALL = 7;
const GAP = '...';

/** Pie de tabla: resumen "Mostrando x a y de z" y navegación anterior, números y siguiente. */
@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  styleUrl: './pagination.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pagination {
  readonly total = input.required<number>();
  readonly pageSize = input.required<number>();
  /** Nombre en plural de lo que se pagina, para el resumen (por ejemplo "citas"). */
  readonly unit = input('registros');
  readonly page = model(1);

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly summary = computed(() => {
    const total = this.total();
    const from = total === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1;
    const to = Math.min(this.page() * this.pageSize(), total);
    return `Mostrando ${from} a ${to} de ${total} ${this.unit()}`;
  });
  protected readonly items = computed(() => pageItems(this.page(), this.pageCount()));

  constructor() {
    // Si el total baja (por ejemplo al filtrar), la página actual no puede quedar fuera de rango.
    effect(() => {
      if (this.page() > this.pageCount()) {
        this.page.set(this.pageCount());
      }
    });
  }

  protected go(target: number): void {
    if (target >= 1 && target <= this.pageCount() && target !== this.page()) {
      this.page.set(target);
    }
  }
}

function pageItems(current: number, pages: number): readonly (number | typeof GAP)[] {
  if (pages <= PAGES_SHOWN_ALL) {
    return Array.from({ length: pages }, (_, index) => index + 1);
  }

  const wanted = new Set([1, pages, current - 1, current, current + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const result: (number | typeof GAP)[] = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) {
      result.push(GAP);
    }
    result.push(value);
  });
  return result;
}
