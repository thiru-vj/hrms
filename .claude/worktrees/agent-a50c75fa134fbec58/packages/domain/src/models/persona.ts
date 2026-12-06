import type { PersonaKey, Role } from '../enums/people';
import type { EmployeeId, UserId } from '../ids';

/** A demo-mode login card (doc 11 §5.4: no passwords). */
export interface DemoPersona {
  key: PersonaKey;
  userId: UserId;
  employeeId: EmployeeId;
  displayName: string;
  email: string;
  /** Primary role shown on the card. */
  role: Role;
  roles: Role[];
  jobTitle: string;
  departmentName: string;
  /** One-sentence summary for the login card. */
  description: string;
  /** "What you can try" bullets. */
  highlights: string[];
  avatarInitials: string;
}
