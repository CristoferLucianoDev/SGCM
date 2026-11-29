import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

const STORAGE_KEY = 'sgcm-cookie-notice';
const SHOW_DELAY_MS = 600;
const LEAVE_ANIMATION_MS = 200;

/**
 * Aviso de cookies: se muestra una vez. Las cookies son solo las de sesión, así que no hay nada
 * que rechazar. Solo se guarda en el almacenamiento local que el aviso ya fue visto; nunca
 * credenciales.
 */
@Component({
  selector: 'app-cookie-notice',
  imports: [RouterLink],
  templateUrl: './cookie-notice.html',
  styleUrl: './cookie-notice.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookieNotice implements OnInit {
  protected readonly visible = signal(false);
  protected readonly leaving = signal(false);

  ngOnInit(): void {
    if (!wasSeen()) {
      setTimeout(() => this.visible.set(true), SHOW_DELAY_MS);
    }
  }

  protected accept(): void {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Sin almacenamiento disponible el aviso reaparecerá la próxima vez; no es un error.
    }
    this.leaving.set(true);
    setTimeout(() => this.visible.set(false), LEAVE_ANIMATION_MS);
  }
}

function wasSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}
