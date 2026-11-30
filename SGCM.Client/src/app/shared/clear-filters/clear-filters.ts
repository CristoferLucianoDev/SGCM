import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AutoFilters } from '../forms/auto-filters';

/** Enlace "Limpiar filtros": aparece solo cuando hay algún filtro aplicado. */
@Component({
  selector: 'app-clear-filters',
  template: `
    @if (filters().active()) {
      <button class="link-btn clear-filters" type="button" (click)="filters().clear()">Limpiar filtros</button>
    }
  `,
  styles: `
    :host { display: contents; }
    .clear-filters { justify-self: start; align-self: center; min-height: 44px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClearFilters {
  readonly filters = input.required<AutoFilters>();
}
