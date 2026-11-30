import {
  ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ToastService } from '../../../core/ui/toast.service';
import { IconInput } from '../../../shared/icon-input/icon-input';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { PasswordField } from '../../../shared/password-field/password-field';
import { AccountsApiService } from '../accounts-api.service';
import { AuthShell } from '../auth-shell/auth-shell';
import {
  confirmError, EMAIL_VALIDATORS, fieldError, fieldsMatch, NEW_PASSWORD_VALIDATORS, PASSWORD_HINT,
} from '../auth-form';

/** Espera que el prototipo muestra antes de permitir reenviar el correo de confirmación. */
const RESEND_COOLDOWN_SECONDS = 30;
const ONE_SECOND_MS = 1000;
const RESEND_TOO_SOON_CODE = 'User.ResendTooSoon';
const TWO_FACTOR_UNAVAILABLE =
  'Tu cuenta usa verificación en dos pasos, que todavía no está disponible en la web.';

type RegisterStep = 'form' | 'sent';

/**
 * Inicio de sesión y registro: una sola tarjeta deslizante cuyo lado visible depende de la ruta
 * (`/login` o `/registro`).
 */
@Component({
  selector: 'app-login-register',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, IconInput, LoadingButton, PasswordField],
  templateUrl: './login-register.html',
  styleUrl: './login-register.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginRegisterPage {
  private readonly auth = inject(AuthService);
  private readonly accounts = inject(AccountsApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  /** `login` o `registro`, tomado del parámetro de la ruta. */
  readonly mode = input.required<string>();

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly isRegister = computed(() => this.mode() === 'registro');

  protected readonly loginForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: EMAIL_VALIDATORS }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly registerForm = new FormGroup(
    {
      email: new FormControl('', { nonNullable: true, validators: EMAIL_VALIDATORS }),
      password: new FormControl('', { nonNullable: true, validators: NEW_PASSWORD_VALIDATORS }),
      confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: fieldsMatch('password', 'confirm') },
  );

  protected readonly loggingIn = signal(false);
  protected readonly loginError = signal<string | null>(null);
  protected readonly registering = signal(false);
  protected readonly registerError = signal<string | null>(null);
  protected readonly step = signal<RegisterStep>('form');
  protected readonly sentTo = signal('');
  protected readonly resending = signal(false);
  protected readonly secondsLeft = signal(0);

  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopCooldown());
  }

  protected fieldError = fieldError;
  protected confirmError = confirmError;

  protected submitLogin(): void {
    this.loginError.set(null);
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { email, password } = this.loginForm.getRawValue();
    this.loggingIn.set(true);
    this.auth.login(email.trim(), password).subscribe({
      next: (outcome) => {
        this.loggingIn.set(false);
        if (outcome.requiresTwoFactor) {
          this.loginError.set(TWO_FACTOR_UNAVAILABLE);
          return;
        }
        void this.goAfterLogin(outcome.pendingStep !== null);
      },
      error: (error: unknown) => {
        this.loggingIn.set(false);
        this.loginError.set(this.apiErrors.from(error).message);
      },
    });
  }

  protected submitRegister(): void {
    this.registerError.set(null);
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const { email, password } = this.registerForm.getRawValue();
    const trimmed = email.trim();
    this.registering.set(true);
    this.accounts.register(trimmed, password).subscribe({
      next: () => {
        this.registering.set(false);
        this.sentTo.set(trimmed);
        this.step.set('sent');
        this.startCooldown();
      },
      error: (error: unknown) => {
        this.registering.set(false);
        this.registerError.set(this.apiErrors.from(error).message);
      },
    });
  }

  protected resend(): void {
    if (this.resending() || this.secondsLeft() > 0) {
      return;
    }

    this.registerError.set(null);
    this.resending.set(true);
    this.accounts.resendConfirmation(this.sentTo()).subscribe({
      next: () => {
        this.resending.set(false);
        this.toasts.show('success', 'Correo reenviado', 'Revisa tu bandeja de entrada.');
        this.startCooldown();
      },
      error: (error: unknown) => {
        this.resending.set(false);
        const apiError = this.apiErrors.from(error);
        this.registerError.set(apiError.message);
        // El backend no indica cuánto falta; se reinicia la espera completa en lugar de dejar
        // el botón libre para que el usuario vuelva a chocar con el mismo 409.
        if (apiError.code === RESEND_TOO_SOON_CODE) {
          this.startCooldown();
        }
      },
    });
  }

  private async goAfterLogin(hasPendingStep: boolean): Promise<void> {
    // Con un paso pendiente la URL guardada se conserva: el primer acceso la usa al terminar.
    const saved = hasPendingStep ? null : this.auth.takeRedirectUrl();
    await this.router.navigateByUrl(hasPendingStep ? '/primer-acceso' : (saved ?? '/inicio'));
  }

  private startCooldown(): void {
    this.stopCooldown();
    this.secondsLeft.set(RESEND_COOLDOWN_SECONDS);
    this.cooldownTimer = setInterval(() => {
      this.secondsLeft.update((seconds) => seconds - 1);
      if (this.secondsLeft() <= 0) {
        this.stopCooldown();
      }
    }, ONE_SECOND_MS);
  }

  private stopCooldown(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }
}
