import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Sprite con todos los iconos de la aplicación. Se renderiza una sola vez en la raíz y el resto de
 * los componentes los usan con `<svg><use href="#nombre"/></svg>`.
 */
@Component({
  selector: 'app-icon-sprite',
  templateUrl: './icon-sprite.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconSprite {}
