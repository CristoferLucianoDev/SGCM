import {
  ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  provideRouter, TitleStrategy, withComponentInputBinding, withInMemoryScrolling,
} from '@angular/router';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/http/auth.interceptor';
import { PageTitleStrategy } from './core/routing/page-title.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Los parámetros de ruta y de consulta (el token de los correos) llegan como inputs del componente.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    // Se espera la restauración de la sesión antes de la primera navegación para que los guards
    // decidan con el estado real y no redirijan a /login a quien ya tiene una sesión válida.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
