import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

/** Error de la API ya normalizado para mostrarlo al usuario. */
export interface ApiError {
  /** Código HTTP; 0 cuando no hubo respuesta (sin conexión, caída). */
  readonly status: number;
  /** Extensión `code` del ProblemDetails (por ejemplo `User.ResendTooSoon`), si existe. */
  readonly code: string | null;
  /** Mensaje en español listo para mostrar. */
  readonly message: string;
}

export const CONNECTION_ERROR_MESSAGE =
  'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
const GENERIC_ERROR_MESSAGE = 'No pudimos completar la solicitud. Inténtalo de nuevo.';
const TOO_MANY_REQUESTS_MESSAGE = 'Hiciste demasiados intentos. Espera un momento e inténtalo de nuevo.';
const SERVER_ERROR_FROM = 500;
const TOO_MANY_REQUESTS = 429;

/** Convierte las respuestas de error de la API (ProblemDetails) en un tipo uniforme. */
@Injectable({ providedIn: 'root' })
export class ApiErrorService {
  /**
   * @param error Lo que lanzó una petición HTTP.
   * @returns El error normalizado. Sin respuesta o con 5xx devuelve un mensaje genérico de
   * conexión, porque el detalle técnico no le sirve al usuario; con 429 conserva el título
   * que envía la API, que indica cuánto esperar.
   */
  from(error: unknown): ApiError {
    if (!(error instanceof HttpErrorResponse)) {
      return { status: 0, code: null, message: GENERIC_ERROR_MESSAGE };
    }

    if (error.status === 0 || error.status >= SERVER_ERROR_FROM) {
      return { status: error.status, code: null, message: CONNECTION_ERROR_MESSAGE };
    }

    const problem = readProblem(error.error);
    const fallback = error.status === TOO_MANY_REQUESTS ? TOO_MANY_REQUESTS_MESSAGE : GENERIC_ERROR_MESSAGE;
    return { status: error.status, code: problem.code, message: problem.title ?? fallback };
  }
}

function readProblem(body: unknown): { title: string | null; code: string | null } {
  if (typeof body !== 'object' || body === null) {
    return { title: null, code: null };
  }

  const record = body as Record<string, unknown>;
  const title = typeof record['title'] === 'string' && record['title'].length > 0 ? record['title'] : null;
  const code = typeof record['code'] === 'string' ? record['code'] : null;
  return { title, code };
}
