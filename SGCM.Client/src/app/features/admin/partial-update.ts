/**
 * Arma el cuerpo de una actualización parcial: solo los campos cuyo valor (sin espacios en los
 * extremos) cambió. El backend distingue un campo omitido de uno enviado, así que lo que no
 * cambió no debe viajar.
 *
 * @returns Los campos modificados, o `null` si no hay ninguno (no hay nada que enviar).
 */
export function buildPatch<K extends string>(
  original: Readonly<Partial<Record<K, string | null>>>,
  edited: Readonly<Record<K, string>>,
  fields: readonly K[],
): Partial<Record<K, string>> | null {
  const patch: Partial<Record<K, string>> = {};
  let changed = false;

  for (const field of fields) {
    const before = original[field] ?? '';
    const after = edited[field].trim();
    if (after !== before.trim()) {
      patch[field] = after;
      changed = true;
    }
  }

  return changed ? patch : null;
}
