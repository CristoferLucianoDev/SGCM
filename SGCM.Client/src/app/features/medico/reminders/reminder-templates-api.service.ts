import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DOCTOR_API } from '../../../core/http/api-paths';
import {
  ReminderPlaceholder, ReminderPlaceholdersResponse, ReminderTemplate, ReminderTemplateInput, ReminderTemplatesPage,
} from '../medico.models';

/** Plantillas por página en la gestión de plantillas (la API admite de 1 a 100). */
export const TEMPLATES_PAGE_SIZE = 10;

/** Gestión de las plantillas de recordatorio del médico autenticado y de los marcadores que admiten. */
@Injectable({ providedIn: 'root' })
export class ReminderTemplatesApiService {
  private readonly http = inject(HttpClient);

  /** Las plantillas propias activas y las globales activas (de solo lectura), globales primero. */
  list(pageNumber: number): Observable<ReminderTemplatesPage> {
    const params = new HttpParams().set('pageNumber', pageNumber).set('pageSize', TEMPLATES_PAGE_SIZE);
    return this.http.get<ReminderTemplatesPage>(DOCTOR_API.reminderTemplates, { params });
  }

  create(input: ReminderTemplateInput): Observable<ReminderTemplate> {
    return this.http.post<ReminderTemplate>(DOCTOR_API.reminderTemplates, trimmed(input));
  }

  update(id: number, input: ReminderTemplateInput): Observable<ReminderTemplate> {
    return this.http.put<ReminderTemplate>(DOCTOR_API.reminderTemplate(id), trimmed(input));
  }

  deactivate(id: number): Observable<void> {
    return this.http.patch<void>(DOCTOR_API.reminderTemplateDeactivate(id), null);
  }

  /** Marcadores que acepta una plantilla, con su descripción, tal como los define el backend. */
  placeholders(): Observable<readonly ReminderPlaceholder[]> {
    return this.http.get<ReminderPlaceholdersResponse>(DOCTOR_API.reminderPlaceholders).pipe(map((response) => response.items));
  }
}

function trimmed(input: ReminderTemplateInput): ReminderTemplateInput {
  return { name: input.name.trim(), subject: input.subject.trim(), bodyTemplate: input.bodyTemplate.trim() };
}
