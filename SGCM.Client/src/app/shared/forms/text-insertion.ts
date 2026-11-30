/** Resultado de insertar texto: el valor nuevo y la posición donde queda el cursor. */
export interface Insertion {
  readonly value: string;
  readonly caret: number;
}

/**
 * Inserta `insert` en `value` donde está el cursor, reemplazando lo que esté seleccionado. Sin posición de cursor
 * (por ejemplo, el campo nunca tuvo foco) lo agrega al final. El cursor queda justo después de lo insertado.
 *
 * @param value Texto actual del campo.
 * @param selectionStart Inicio de la selección, o `null` si no hay cursor.
 * @param selectionEnd Fin de la selección, o `null` si no hay cursor.
 * @param insert Texto a insertar.
 */
export function insertAtCursor(
  value: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  insert: string,
): Insertion {
  const start = selectionStart === null ? value.length : clamp(selectionStart, value.length);
  const end = selectionEnd === null ? start : Math.max(start, clamp(selectionEnd, value.length));
  return { value: value.slice(0, start) + insert + value.slice(end), caret: start + insert.length };
}

function clamp(position: number, length: number): number {
  return Math.min(Math.max(position, 0), length);
}
