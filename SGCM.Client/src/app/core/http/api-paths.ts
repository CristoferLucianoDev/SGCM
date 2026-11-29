/**
 * Rutas de la API. Son relativas al origen: en local las atiende el proxy de `ng serve` y en
 * Netlify la redirección /api/*, así el navegador siempre ve la API en el mismo origen y las
 * cookies de sesión no cruzan dominios.
 */
export const API_PREFIX = '/api/';

export const AUTH_API = {
  login: '/api/auth/login',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  changeTemporaryPassword: '/api/auth/change-temporary-password',
} as const;

export const ACCOUNTS_API = {
  register: '/api/accounts/register',
  resendConfirmation: '/api/accounts/resend-confirmation',
  confirmEmail: '/api/accounts/confirm-email',
  forgotPassword: '/api/accounts/forgot-password',
  resetPassword: '/api/accounts/reset-password',
} as const;

/** Endpoints que completan el perfil y devuelven una sesión nueva. */
export const PROFILE_COMPLETION_API = ['/api/patients/profile', '/api/doctors/profile'] as const;

/** Encabezado que pide al backend guardar el refresh token en una cookie HttpOnly. */
export const SESSION_MODE_HEADER = 'X-SGCM-Session';
export const SESSION_MODE_COOKIE = 'cookie';
