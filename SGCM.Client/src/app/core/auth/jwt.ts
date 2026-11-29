import { PendingStep, SessionClaims, UserRole } from './session.models';

const ROLES: readonly UserRole[] = ['Patient', 'Doctor', 'Administrator'];
const PENDING_STEPS: readonly PendingStep[] = ['change_password', 'doctor_profile', 'patient_profile'];
const MILLISECONDS_PER_SECOND = 1000;

/**
 * Decodifica el payload de un JWT sin librerías. El payload usa base64url, que difiere de base64
 * en `-`, `_` y la ausencia de relleno, así que se normaliza antes de usar `atob`.
 *
 * @param token JWT completo (encabezado.payload.firma).
 * @returns El payload como objeto, o `null` si el token está mal formado.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }

  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Extrae los datos de sesión del access token.
 *
 * @param token Access token en memoria.
 * @returns Las claims de sesión, o `null` si el token no trae un rol y un vencimiento válidos.
 */
export function readSessionClaims(token: string): SessionClaims | null {
  const payload = decodeJwtPayload(token);
  if (payload === null) {
    return null;
  }

  const role = readRole(payload['role']);
  const exp = payload['exp'];
  if (role === null || typeof exp !== 'number') {
    return null;
  }

  return {
    role,
    pendingStep: readPendingStep(payload['pending_step']),
    expiresAt: new Date(exp * MILLISECONDS_PER_SECOND),
  };
}

/** Un token con varios roles trae `role` como arreglo; se toma el primero conocido. */
function readRole(value: unknown): UserRole | null {
  const candidates = Array.isArray(value) ? value : [value];
  return ROLES.find((role) => candidates.includes(role)) ?? null;
}

function readPendingStep(value: unknown): PendingStep | null {
  return PENDING_STEPS.find((step) => step === value) ?? null;
}
