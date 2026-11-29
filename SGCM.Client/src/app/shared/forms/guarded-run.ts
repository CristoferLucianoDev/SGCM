import { WritableSignal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

/** Resultado de `runGuarded` cuando ya había una petición en curso y esta no se envió. */
export const BUSY = Symbol('busy');

/**
 * Envía una petición con una bandera de ocupado: mientras dura, un segundo intento (por ejemplo, un
 * doble clic) no envía nada. La bandera se apaga al terminar, bien o mal.
 *
 * @param busy Bandera que usa la pantalla para deshabilitar el botón y mostrar su carga.
 * @param request Petición a enviar.
 * @returns El valor de la respuesta, o `BUSY` si ya había otra petición en curso.
 * @throws El error de la petición, para que la pantalla lo ubique en su campo.
 */
export async function runGuarded<T>(busy: WritableSignal<boolean>, request: Observable<T>): Promise<T | typeof BUSY> {
  if (busy()) {
    return BUSY;
  }
  busy.set(true);
  try {
    return await firstValueFrom(request);
  } finally {
    busy.set(false);
  }
}
