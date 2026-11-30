import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiErrorService } from '../../../core/http/api-error.service';
import { ConfirmActionError, ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { parseId } from '../../../shared/format/format';
import { BUSY, runGuarded } from '../../../shared/forms/guarded-run';
import { insertAtCursor } from '../../../shared/forms/text-insertion';
import { ServerErrors } from '../../../shared/forms/server-errors';
import { LoadingButton } from '../../../shared/loading-button/loading-button';
import { Pagination } from '../../../shared/pagination/pagination';
import { keepLastValue } from '../../../shared/resource/keep-last-value';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import { backendRequired, fieldError } from '../../acceso/auth-form';
import { ReminderTemplate, ReminderTemplateInput } from '../medico.models';
import { TEMPLATES_PAGE_SIZE, ReminderTemplatesApiService } from './reminder-templates-api.service';
import { TEMPLATE_FIELDS, TEMPLATE_RULES } from './reminders-errors';

type TemplateField = 'name' | 'subject' | 'bodyTemplate';
/** Campos de texto donde se insertan los marcadores. */
type InsertTarget = 'subject' | 'bodyTemplate';

const SERVER_ERROR_FROM = 500;

/** Longitud máxima sobre el texto sin espacios en los extremos, como la valida el backend. */
function trimmedMax(max: number, message: string) {
  return (control: AbstractControl): ValidationErrors | null =>
    typeof control.value === 'string' && control.value.trim().length > max ? { backend: message } : null;
}

/**
 * Plantillas de recordatorio del médico: las globales se ven de solo lectura y las propias se crean, editan y
 * desactivan. Junto al formulario se muestran los marcadores que admite una plantilla, tal como los define la API.
 */
@Component({
  selector: 'app-reminders',
  imports: [ReactiveFormsModule, LoadingButton, Pagination, SkeletonRows],
  templateUrl: './reminders.html',
  styleUrl: './reminders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RemindersPage {
  private readonly router = inject(Router);
  private readonly api = inject(ReminderTemplatesApiService);
  private readonly apiErrors = inject(ApiErrorService);
  private readonly toasts = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('formHeading');
  private readonly subjectField = viewChild<ElementRef<HTMLInputElement>>('subjectField');
  private readonly bodyField = viewChild<ElementRef<HTMLTextAreaElement>>('bodyField');
  /** Último campo de texto que tuvo foco; los marcadores se insertan ahí. Sin foco previo, en el cuerpo. */
  private lastFocused: InsertTarget | null = null;

  /** Página de la lista, desde la URL (`?pagina=`), enlazada por `withComponentInputBinding`. */
  readonly pagina = input<string | undefined>();

  protected readonly pageSize = TEMPLATES_PAGE_SIZE;
  protected readonly pageNumber = computed(() => parseId(this.pagina()) ?? 1);

  protected readonly resource = rxResource({
    params: () => this.pageNumber(),
    stream: ({ params }) => this.api.list(params),
  });
  private readonly kept = keepLastValue(this.resource, (error) =>
    this.toasts.show('error', 'No pudimos actualizar tus plantillas', this.apiErrors.from(error).message),
  );
  protected readonly page = this.kept.data;
  protected readonly loading = this.kept.initialLoading;
  protected readonly problem = computed(() => {
    const error = this.kept.blockingError();
    if (error === undefined) {
      return null;
    }
    const apiError = this.apiErrors.from(error);
    return { message: apiError.message, retry: apiError.status === 0 || apiError.status >= SERVER_ERROR_FROM };
  });

  protected readonly placeholders = rxResource({ stream: () => this.api.placeholders() });
  protected readonly placeholderList = computed(() => (this.placeholders.hasValue() ? this.placeholders.value() : []));

  /** Plantilla que se está editando; `null` con el formulario en modo de alta. */
  protected readonly editing = signal<ReminderTemplate | null>(null);
  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [backendRequired(TEMPLATE_RULES.nameRequired), trimmedMax(TEMPLATE_RULES.nameMax, TEMPLATE_RULES.nameTooLong)],
    }),
    subject: new FormControl('', {
      nonNullable: true,
      validators: [backendRequired(TEMPLATE_RULES.subjectRequired), trimmedMax(TEMPLATE_RULES.subjectMax, TEMPLATE_RULES.subjectTooLong)],
    }),
    bodyTemplate: new FormControl('', {
      nonNullable: true,
      validators: [backendRequired(TEMPLATE_RULES.bodyRequired), trimmedMax(TEMPLATE_RULES.bodyMax, TEMPLATE_RULES.bodyTooLong)],
    }),
  });
  protected readonly saving = signal(false);
  private readonly errors = new ServerErrors(TEMPLATE_FIELDS);
  protected readonly topError = this.errors.topError;

  constructor() {
    for (const [name, control] of Object.entries<AbstractControl>(this.form.controls)) {
      control.valueChanges.subscribe(() => this.errors.clearField(name));
    }
    // Si la página pedida ya no existe (por ejemplo, se desactivó la última plantilla de la última página), se vuelve a la última.
    effect(() => {
      const data = this.page();
      if (data !== undefined && data.items.length === 0 && data.totalCount > 0 && this.pageNumber() > 1) {
        const last = Math.max(1, Math.ceil(data.totalCount / this.pageSize));
        untracked(() => this.goToPage(last));
      }
    });
  }

  protected err(name: TemplateField): string | null {
    return this.errors.forField(name) ?? fieldError(this.form.controls[name]);
  }

  protected rememberFocus(field: InsertTarget): void {
    this.lastFocused = field;
  }

  /**
   * Inserta un marcador en el asunto o en el cuerpo, donde esté el cursor, y devuelve el foco al campo justo después
   * del marcador. Si el campo nunca tuvo foco, lo agrega al final del cuerpo.
   */
  protected insertPlaceholder(placeholder: string): void {
    const field: InsertTarget = this.lastFocused ?? 'bodyTemplate';
    const element = (field === 'subject' ? this.subjectField() : this.bodyField())?.nativeElement;
    const control = this.form.controls[field];
    if (element === undefined) {
      return;
    }
    // Un campo que nunca tuvo foco no tiene cursor propio: el marcador va al final.
    const hasCursor = this.lastFocused === field;
    const result = insertAtCursor(
      control.value, hasCursor ? element.selectionStart : null, hasCursor ? element.selectionEnd : null, placeholder,
    );
    control.setValue(result.value);
    control.markAsDirty();
    element.focus();
    element.setSelectionRange(result.caret, result.caret);
    this.lastFocused = field;
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], { queryParams: { pagina: page > 1 ? page : null } });
  }

  protected startEdit(template: ReminderTemplate): void {
    this.errors.clear();
    this.form.reset({ name: template.name, subject: template.subject, bodyTemplate: template.bodyTemplate });
    this.editing.set(template);
    setTimeout(() => this.heading()?.nativeElement.focus());
  }

  protected cancelEdit(): void {
    if (!this.saving()) {
      this.errors.clear();
      this.form.reset();
      this.editing.set(null);
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.errors.clear();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const input: ReminderTemplateInput = this.form.getRawValue();
    const target = this.editing();
    try {
      const request = target === null ? this.api.create(input) : this.api.update(target.id, input);
      if ((await runGuarded(this.saving, request)) === BUSY) {
        return;
      }
    } catch (error: unknown) {
      this.errors.show(this.apiErrors.from(error));
      return;
    }
    this.toasts.show(
      'success', target === null ? 'Plantilla creada' : 'Plantilla guardada', 'Ya puedes usarla en tus recordatorios.',
    );
    this.form.reset();
    this.editing.set(null);
    this.resource.reload();
  }

  /** Desactiva una plantilla propia con confirmación; los recordatorios ya programados con ella no cambian. */
  protected async deactivate(template: ReminderTemplate): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      icon: 'm-trash',
      title: `¿Desactivar "${template.name}"?`,
      text: 'Ya no podrás usarla en nuevos recordatorios. Los recordatorios programados no cambian.',
      confirmLabel: 'Desactivar',
      loadingLabel: 'Desactivando',
      action: async () => {
        try {
          await firstValueFrom(this.api.deactivate(template.id));
        } catch (error: unknown) {
          const apiError = this.apiErrors.from(error);
          throw new ConfirmActionError(apiError.message, apiError.code);
        }
      },
    });
    if (!confirmed) {
      return;
    }
    this.toasts.show('success', 'Plantilla desactivada', 'Ya no aparece en tus plantillas.');
    if (this.editing()?.id === template.id) {
      this.cancelEdit();
    }
    this.resource.reload();
  }
}
