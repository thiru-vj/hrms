import type { AuthSession, DemoPersona, PersonaKey } from '@hrms/domain';

/** Live login form (doc 06): workspace = organization slug. */
export interface LoginInput {
  workspace: string;
  email: string;
  password: string;
}

export interface ForgotPasswordInput {
  workspace: string;
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

/**
 * Authentication. Demo adapters implement the persona methods and reject `login` /
 * password flows with `NOT_SUPPORTED_IN_MODE`; live adapters do the reverse.
 */
export interface AuthService {
  /** Demo: the three persona cards. Live: `NOT_SUPPORTED_IN_MODE`. */
  listPersonas(): Promise<DemoPersona[]>;
  /** Demo: sign in as a persona, no password. */
  loginAsPersona(persona: PersonaKey): Promise<AuthSession>;
  /** `POST /auth/login`. Fails with `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED` or `RATE_LIMITED`. */
  login(input: LoginInput): Promise<AuthSession>;
  /** `POST /auth/logout`. Idempotent. */
  logout(): Promise<void>;
  /** Restore the session on startup (refresh in live mode); `null` when signed out. */
  getSession(): Promise<AuthSession | null>;
  /** `POST /auth/password/forgot`. Always resolves (no account enumeration). */
  forgotPassword(input: ForgotPasswordInput): Promise<void>;
  /** `POST /auth/password/reset`. `INVALID_RESET_TOKEN` when expired or used. */
  resetPassword(input: ResetPasswordInput): Promise<void>;
}
