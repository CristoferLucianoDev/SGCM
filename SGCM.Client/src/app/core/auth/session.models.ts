/** Rol del usuario, tal como llega en el claim `role` del access token. */
export type UserRole = 'Patient' | 'Doctor' | 'Administrator';

/** Paso que el usuario debe completar antes de usar la aplicación (claim `pending_step`). */
export type PendingStep = 'change_password' | 'doctor_profile' | 'patient_profile';

/** Datos de la sesión leídos del payload del access token. */
export interface SessionClaims {
  readonly role: UserRole;
  readonly pendingStep: PendingStep | null;
  /** Vencimiento del access token. */
  readonly expiresAt: Date;
}

/** Respuesta de POST /api/auth/login. En modo cookie el refresh token no viaja en el cuerpo. */
export interface LoginResponse {
  readonly requiresTwoFactor: boolean;
  readonly accessToken: string | null;
  readonly pendingStep: PendingStep | null;
}

/** Respuesta de POST /api/auth/refresh en modo cookie. */
export interface RefreshResponse {
  readonly accessToken: string;
  readonly pendingStep: PendingStep | null;
}

/** Resultado de iniciar sesión que necesita la pantalla de acceso para decidir a dónde ir. */
export interface LoginOutcome {
  readonly requiresTwoFactor: boolean;
  readonly pendingStep: PendingStep | null;
}

/** Sesión nueva que devuelven el cambio de contraseña temporal y los endpoints de completar el perfil. */
export interface SessionResponse {
  readonly accessToken: string;
  readonly pendingStep: PendingStep | null;
}
