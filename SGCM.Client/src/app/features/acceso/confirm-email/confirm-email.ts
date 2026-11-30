import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { IconInput } from '../../../shared/icon-input/icon-input';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { AccountsApiService } from '../accounts-api.service';
import { AuthShell } from '../auth-shell/auth-shell';
import { EMAIL_VALIDATORS, fieldError } from '../auth-form';

type ConfirmState = 'idle' | 'confirming' | 'confirmed' | 'failed';

const MISSING_TOKEN_MESSAGE = 'El enlace de confirmación no es válido o está incompleto.';

/**
 * Destino del enlace del correo de confirmación. El token no se envía al cargar la página: el
 * correo puede ser abierto por escáneres de enlaces, y como la confirmación es un POST iniciado
 * con un botón, esos escáneres no consumen el token.
 */
@Component({
  selector: 'app-confirm-email',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, IconInput, LoadingButton],
  templateUrl: './confirm-email.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmEmailPage {
  private readonly accounts = inject(AccountsApiService);
  private readonly apiErrors = inject(ApiErrorService);

  /** Parámetro `token` de la URL. */
  readonly token = input<string | undefined>();

  protected readonly state = signal<ConfirmState>('idle');
  protected readonly failure = signal<string | null>(null);
  protected readonly hasToken = computed(() => !!this.token());
  protected readonly showResend = computed(() => this.state() === 'failed' || !this.hasToken());
  protected readonly message = computed(() => this.failure() ?? (this.hasToken() ? null : MISSING_TOKEN_MESSAGE));

  protected readonly resendForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: EMAIL_VALIDATORS }),
  });
  protected readonly resending = signal(false);
  protected readonly resendResult = signal<{ ok: boolean; text: string } | null>(null);
  protected readonly fieldError = fieldError;

  protected confirm(): void {
    const token = this.token();
    if (!token || this.state() === 'confirming') {
      return;
    }

    this.state.set('confirming');
    this.failure.set(null);
    this.accounts.confirmEmail(token).subscribe({
      next: () => this.state.set('confirmed'),
      error: (error: unknown) => {
        this.failure.set(this.apiErrors.from(error).message);
        this.state.set('failed');
      },
    });
  }

  protected resend(): void {
    this.resendResult.set(null);
    if (this.resendForm.invalid) {
      this.resendForm.markAllAsTouched();
      return;
    }

    this.resending.set(true);
    this.accounts.resendConfirmation(this.resendForm.controls.email.value.trim()).subscribe({
      next: () => {
        this.resending.set(false);
        this.resendResult.set({ ok: true, text: 'Te enviamos un enlace nuevo. Revisa tu correo.' });
      },
      error: (error: unknown) => {
        this.resending.set(false);
        this.resendResult.set({ ok: false, text: this.apiErrors.from(error).message });
      },
    });
  }
}
