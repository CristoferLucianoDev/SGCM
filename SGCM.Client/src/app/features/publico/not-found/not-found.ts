import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicHeader } from '../../../shared/public-header/public-header';
import { SiteFooter } from '../../../shared/site-footer/site-footer';

/** Página que se muestra para cualquier URL que no corresponde a una pantalla. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, PublicHeader, SiteFooter],
  template: `
    <app-public-header />
    <main class="not-found">
      <p class="code" aria-hidden="true">404</p>
      <h1>No encontramos esta página</h1>
      <p class="muted">La dirección no existe o ya no está disponible. Revisa que esté bien escrita o vuelve al inicio.</p>
      <a class="btn" routerLink="/">Volver al inicio</a>
    </main>
    <app-site-footer />
  `,
  styles: `
    .not-found { max-width: 560px; margin: 0 auto; padding: 4rem 1.5rem 6rem; display: grid; gap: 1rem; justify-items: start; }
    .code { font-family: var(--display); font-weight: 700; font-size: clamp(4rem, 14vw, 7rem); line-height: 1; color: var(--pine); letter-spacing: -.03em; }
    h1 { font-size: clamp(1.8rem, 4vw, 2.4rem); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {}
