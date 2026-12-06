import type {
  Address,
  CurrentUser,
  EmergencyContact,
  Employee,
  Session,
  SessionId,
} from '@hrms/domain';
import type { VersionInput } from './shared';

/** `PATCH /me/profile`: only the allow-listed fields (B12). Full replacement of these four. */
export interface UpdateProfileInput extends VersionInput {
  phone: string | null;
  personalEmail: string | null;
  address: Address | null;
  emergencyContact: EmergencyContact | null;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

/** The signed-in user's own data. Identity always comes from the session. */
export interface MeService {
  /** `GET /me`: user, roles, permissions (UX only). */
  get(): Promise<CurrentUser>;
  /** The caller's full employee profile (`employee:read:self`). */
  getProfile(): Promise<Employee>;
  /** Non-allow-listed fields are rejected with `VALIDATION_ERROR`. */
  updateProfile(input: UpdateProfileInput): Promise<Employee>;
  /** `POST /me/password`. Wrong current password → `VALIDATION_ERROR` on `currentPassword`. */
  changePassword(input: ChangePasswordInput): Promise<void>;
  /** `GET /me/sessions`. */
  listSessions(): Promise<Session[]>;
  /** `DELETE /me/sessions/{id}`. */
  revokeSession(id: SessionId): Promise<void>;
}
