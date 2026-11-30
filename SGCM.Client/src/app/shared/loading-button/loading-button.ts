import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Botón con estado de carga. Se usa como atributo sobre un `<button class="btn">` para conservar
 * los estilos de botón; mientras `loading` es verdadero se bloquea y muestra el indicador con la
 * etiqueta `loadingLabel`, de modo que la carga dependa de la petición real y no de un temporizador.
 */
@Component({
  selector: 'button[appLoadingButton]',
  templateUrl: './loading-button.html',
  styleUrl: './loading-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-loading]': 'loading()',
    '[attr.aria-busy]': 'loading() ? "true" : null',
    '[disabled]': 'loading() || disabled()',
  },
})
export class LoadingButton {
  readonly loading = input(false);
  readonly loadingLabel = input('Cargando');
  readonly disabled = input(false);
}
