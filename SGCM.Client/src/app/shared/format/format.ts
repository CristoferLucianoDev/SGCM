const FEE_FORMAT = new Intl.NumberFormat('es-DO', { maximumFractionDigits: 2 });
const TITLE_WORD = /^dra?\.?$/i;
const MAX_INITIALS = 2;

/** Tarifa en pesos dominicanos, por ejemplo `RD$ 3,500`. */
export function formatFee(amount: number): string {
  return `RD$ ${FEE_FORMAT.format(amount)}`;
}

/** Iniciales para el avatar: las de las dos primeras palabras del nombre, sin el título (Dr., Dra.). */
export function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter((word) => word.length > 0 && !TITLE_WORD.test(word))
    .slice(0, MAX_INITIALS)
    .map((word) => word[0].toUpperCase())
    .join('');
}

/** Entero positivo de un query param, o `null` si falta o no es válido. */
export function parseId(value: string | null | undefined): number | null {
  // Solo dígitos: Number() también aceptaría '1e2' o '0x10', que darían dos URLs distintas para lo mismo.
  const parsed = Number(value);
  return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
