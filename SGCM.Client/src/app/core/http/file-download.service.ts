import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, from, map, Observable, switchMap, throwError } from 'rxjs';

/** Archivo que devolvió la API: su contenido y el nombre que indicó, si lo indicó. */
export interface DownloadedFile {
  readonly blob: Blob;
  readonly fileName: string | null;
}

const EXTENDED_NAME = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/;
const QUOTED_NAME = /filename\s*=\s*"([^"]+)"/;
const PLAIN_NAME = /filename\s*=\s*([^;]+)/;
const UNSAFE_NAME_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;

/**
 * Nombre de archivo del encabezado `Content-Disposition`. Prefiere `filename*` (con la codificación UTF-8 de los
 * acentos) y cae en `filename`. Quita caracteres que un sistema de archivos no admite.
 *
 * @returns El nombre, o `null` si el encabezado no existe o no trae uno.
 */
export function fileNameFromContentDisposition(header: string | null): string | null {
  if (header === null) {
    return null;
  }
  const extended = EXTENDED_NAME.exec(header)?.[1].trim();
  const raw = extended !== undefined ? decodeSafely(extended) : (QUOTED_NAME.exec(header)?.[1] ?? PLAIN_NAME.exec(header)?.[1])?.trim();
  const clean = raw?.replace(UNSAFE_NAME_CHARS, '_').trim();
  return clean === undefined || clean === '' ? null : clean;
}

function decodeSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Descarga de archivos que genera la API. La petición y el guardado van separados: `postForFile` devuelve el archivo y
 * `save` lo entrega al navegador sin abrir pestañas nuevas.
 */
@Injectable({ providedIn: 'root' })
export class FileDownloadService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  /**
   * Pide con POST un archivo. Con un error de la API el cuerpo llega como blob: se lee de nuevo como JSON para que
   * `ApiErrorService` encuentre el título y el `code` del ProblemDetails.
   */
  postForFile(url: string, body: unknown): Observable<DownloadedFile> {
    return this.http.post(url, body, { observe: 'response', responseType: 'blob' }).pipe(
      map((response: HttpResponse<Blob>) => ({
        blob: response.body ?? new Blob(),
        fileName: fileNameFromContentDisposition(response.headers.get('Content-Disposition')),
      })),
      catchError((error: unknown) => this.readBlobError(error)),
    );
  }

  /**
   * Guarda el archivo con el nombre de la API, o con `fallbackName` si no lo indicó. Usa un enlace temporal con
   * `download`, así el navegador descarga sin abrir otra pestaña.
   */
  save(file: DownloadedFile, fallbackName: string): void {
    const url = URL.createObjectURL(file.blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = file.fileName ?? fallbackName;
    link.hidden = true;
    this.document.body.appendChild(link);
    try {
      link.click();
    } finally {
      // Se libera en el turno siguiente para no cortar la descarga que el clic acaba de iniciar. Va en `finally`
      // para que el enlace y la URL no queden colgados si el clic lanza una excepción.
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url));
    }
  }

  private readBlobError(error: unknown): Observable<never> {
    if (!(error instanceof HttpErrorResponse) || !(error.error instanceof Blob)) {
      return throwError(() => error);
    }
    const { status, statusText, url, headers } = error;
    return from(error.error.text()).pipe(
      map((text) => parseJson(text)),
      switchMap((body) => throwError(() => new HttpErrorResponse({ error: body, status, statusText, url: url ?? undefined, headers }))),
    );
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
