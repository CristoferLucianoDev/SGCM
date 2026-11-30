import {
  ChangeDetectionStrategy, Component, HostListener, computed, inject, signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Brand } from '../brand/brand';
import { SiteFooter } from '../site-footer/site-footer';
import { NAV_BY_ROLE } from './nav-items';
import { ShellUserApiService } from './shell-user-api.service';

/**
 * Estructura de las pantallas con sesión: menú lateral (cajón con botón en pantallas pequeñas),
 * contenido y pie de página.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Brand, SiteFooter],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly shellUsers = inject(ShellUserApiService);

  protected readonly menuOpen = signal(false);
  protected readonly loggingOut = signal(false);
  protected readonly items = computed(() => {
    const role = this.auth.role();
    return role === null ? [] : NAV_BY_ROLE[role];
  });
  /** Nombre del usuario según el perfil de su rol; mientras llega (o si falla) se muestra solo el rol. */
  private readonly userResource = rxResource({
    params: () => this.auth.role() ?? undefined,
    stream: ({ params }) => this.shellUsers.load(params),
  });
  protected readonly user = computed(() => {
    const role = this.auth.role();
    if (role === null) {
      return null;
    }
    return this.userResource.hasValue() ? this.userResource.value() : this.shellUsers.roleOnly(role);
  });

  @HostListener('document:keydown.escape')
  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected logout(): void {
    if (this.loggingOut()) {
      return;
    }
    this.loggingOut.set(true);
    this.auth.logout().subscribe(() => {
      this.loggingOut.set(false);
      void this.router.navigateByUrl('/');
    });
  }
}
