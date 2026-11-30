import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Brand } from '../../../shared/brand/brand';

/**
 * Tarjeta deslizante de las pantallas de acceso. Tiene dos lados: el de iniciar sesión (contenido
 * `[signin]`) y el de crear cuenta (contenido `[signup]`); `registerMode` decide cuál se ve y
 * desliza el panel de la marca hacia el otro lado.
 */
@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink, Brand],
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {
  readonly registerMode = input(false);
}
