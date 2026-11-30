import { PendingStep, UserRole } from '../session.models';

const SECONDS_PER_HOUR = 3600;

/** JWT sin firma verdadera con las claims que lee la app; solo para pruebas. */
export function fakeJwt(role: UserRole, pendingStep: PendingStep | null = null, expiresInSeconds = SECONDS_PER_HOUR): string {
  const encode = (value: object): string =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = {
    sub: '1',
    role,
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    ...(pendingStep === null ? {} : { pending_step: pendingStep }),
  };
  return `${encode({ alg: 'none' })}.${encode(payload)}.firma`;
}
