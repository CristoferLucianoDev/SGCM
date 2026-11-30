import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmModal } from './shared/confirm-modal/confirm-modal';
import { CookieNotice } from './shared/cookie-notice/cookie-notice';
import { IconSprite } from './shared/icon-sprite/icon-sprite';
import { ToastHost } from './shared/toast-host/toast-host';

/** Raíz de la aplicación: la salida del router y los elementos globales (iconos, avisos, confirmaciones). */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, IconSprite, ToastHost, ConfirmModal, CookieNotice],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
