import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/ui/toast.service';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { PublicHeader } from '../../../shared/public-header/public-header';
import { SiteFooter } from '../../../shared/site-footer/site-footer';

/** FormSubmit reenvía el formulario al correo asociado; no hace falta backend propio. */
const REPORT_ENDPOINT = environment.reportProblemEndpoint;
const NAME_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 150;
const DESCRIPTION_MAX_LENGTH = 2000;
const VALIDATION_MESSAGE = 'Completa nombre, un correo válido, el tipo de problema y la descripción.';
const SEND_ERROR_MESSAGE = 'No pudimos enviar tu reporte. Revisa tu conexión e inténtalo de nuevo.';

export const PROBLEM_TYPES: readonly string[] = [
  'No puedo iniciar sesión o crear mi cuenta', 'Problema con una cita', 'Error en una pantalla',
  'Datos de mi perfil o historial', 'Sugerencia', 'Otro',
];
export const REPORTER_ROLES: readonly string[] = ['Paciente', 'Médico', 'Administración', 'Visitante'];

interface FormSubmitResponse {
  readonly success?: boolean | string;
  readonly message?: string;
}

/** Formulario para reportar un problema; el envío conserva el de FormSubmit del prototipo. */
@Component({
  selector: 'app-report-problem',
  imports: [ReactiveFormsModule, PublicHeader, SiteFooter, LoadingButton],
  templateUrl: './report-problem.html',
  styleUrl: './report-problem.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportProblemPage {
  private readonly http = inject(HttpClient);
  private readonly toasts = inject(ToastService);

  protected readonly problemTypes = PROBLEM_TYPES;
  protected readonly roles = REPORTER_ROLES;
  protected readonly descriptionMax = DESCRIPTION_MAX_LENGTH;
  protected readonly nameMax = NAME_MAX_LENGTH;
  protected readonly emailMax = EMAIL_MAX_LENGTH;

  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(NAME_MAX_LENGTH)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(EMAIL_MAX_LENGTH)] }),
    tipo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    rol: new FormControl(REPORTER_ROLES[0], { nonNullable: true }),
    descripcion: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(DESCRIPTION_MAX_LENGTH)] }),
    // Campo trampa: las personas no lo ven; si llega con texto, es un robot y se descarta el envío.
    _honey: new FormControl('', { nonNullable: true }),
  });
  protected readonly sending = signal(false);
  protected readonly sentTo = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected invalid(name: 'nombre' | 'email' | 'tipo' | 'descripcion'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected submit(): void {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage.set(VALIDATION_MESSAGE);
      return;
    }

    const data = this.form.getRawValue();
    if (data._honey) {
      return;
    }

    this.sending.set(true);
    this.http
      .post<FormSubmitResponse>(
        REPORT_ENDPOINT,
        { ...data, _subject: `SGCM: ${data.tipo}`, _template: 'table', _captcha: 'false' },
        { headers: { Accept: 'application/json' } },
      )
      .subscribe({
        next: (response) => {
          this.sending.set(false);
          if (response.success === false || response.success === 'false') {
            this.errorMessage.set(SEND_ERROR_MESSAGE);
            return;
          }
          this.sentTo.set(data.email);
          this.toasts.show('success', 'Reporte enviado', 'Te responderemos por correo.');
        },
        error: () => {
          this.sending.set(false);
          this.errorMessage.set(SEND_ERROR_MESSAGE);
        },
      });
  }

  protected reset(): void {
    this.form.reset();
    this.form.controls.rol.setValue(REPORTER_ROLES[0]);
    this.sentTo.set(null);
    this.errorMessage.set(null);
  }
}
