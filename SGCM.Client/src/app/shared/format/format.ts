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

const MINUTES_PER_HOUR = 60;

/** Tiempo restante en lenguaje corriente: `45 min`, `2 h` o `3 h 20 min`. Menos de un minuto se muestra como `0 min`. */
export function formatMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Hora de la API (`HH:mm` o `HH:mm:ss`) como `8:00` o `14:30`; si no tiene ese formato, se devuelve tal cual. */
export function formatClock(time: string): string {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  return match === null ? time : `${Number(match[1])}:${match[2]}`;
}
