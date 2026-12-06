import type { RuntimeConfig } from '@hrms/data-access';
import type { AuditLog, EmployeeId, Permission, TimeZone, UserId } from '@hrms/domain';
import type { NotificationRow } from '@hrms/mock-data';
import type { MockDb } from './db/mock-db';
import type { Persistence, SeedFn } from './db/persistence';
import type { Actor, ActorStore } from './engine/actor';
import { recordAudit } from './engine/audit';
import type { AuditEntry } from './engine/audit';
import type { EngineClock } from './engine/clock';
import type { FaultInjector } from './engine/faults';
import {
  isTeamMember,
  requireActor,
  requirePermission,
  requireVisible,
  scopeFor,
  teamMemberIds,
} from './engine/guard';
import type { Scope, ScopePermissions, VisibilityPermissions } from './engine/guard';
import type { IdGenerator } from './engine/ids';
import type { Latency } from './engine/latency';
import { notify } from './engine/notify';
import type { NotificationMessage } from './engine/notify';

/** Runtime settings of one mock adapter instance. */
export interface MockConfig {
  /** The app's runtime config (from `AdapterContext`), when built through the loader. */
  runtime: RuntimeConfig | null;
  /** Zone used to compute "today" for the default seed. */
  seedTimeZone: TimeZone;
  /** PRNG seed for the default generator. */
  seed: number;
}

/**
 * Everything a mock service needs, passed to every `create<Name>Service(ctx)` factory.
 * Services never touch storage, timers or the fault injector directly: `withEngine`
 * (applied automatically in `create-mock-services.ts`) handles them.
 */
export interface MockContext {
  readonly db: MockDb;
  readonly clock: EngineClock;
  readonly ids: IdGenerator;
  readonly config: MockConfig;
  /** The demo session (who is signed in). */
  readonly session: ActorStore;
  readonly latency: Latency;
  readonly faults: FaultInjector;
  readonly persistence: Persistence;
  /** Builds a fresh dataset (used by reset). */
  readonly seed: SeedFn;

  /** The signed-in actor, or `null`. */
  actor(): Actor | null;
  /** The signed-in actor; `unauthenticated` when signed out. */
  requireActor(): Actor;
  /** Signed in and holding `permission`; else `unauthenticated` / `forbidden`. */
  requirePermission(permission: Permission): Actor;
  /**
   * Signed in and allowed to see a resource owned by `ownerEmployeeId`; resources outside
   * the actor's scope are `not_found` (not forbidden).
   */
  requireVisible(ownerEmployeeId: EmployeeId | null, permissions: VisibilityPermissions): Actor;
  /** Signed in, plus the widest scope held (`org` > `team` > `self`); none → `forbidden`. */
  scopeFor(permissions: ScopePermissions): { actor: Actor; scope: Scope };
  /** Is `employeeId` a direct report of the actor? */
  isTeamMember(employeeId: EmployeeId): boolean;
  /** Direct reports of the actor. */
  teamMemberIds(): Set<EmployeeId>;

  /** Append an audit entry for the current actor (see `engine/audit.ts`). */
  audit(entry: AuditEntry): AuditLog;
  /** Send in-app notifications (see `engine/notify.ts`). */
  notify(
    recipientUserIds: readonly (UserId | null | undefined)[],
    message: NotificationMessage,
  ): NotificationRow[];
  /** `db.transaction`: all-or-nothing; rolls back on throw. */
  transaction<T>(fn: () => T): T;
}

export interface MockContextParts {
  db: MockDb;
  clock: EngineClock;
  ids: IdGenerator;
  config: MockConfig;
  session: ActorStore;
  latency: Latency;
  faults: FaultInjector;
  persistence: Persistence;
  seed: SeedFn;
}

export function createMockContext(parts: MockContextParts): MockContext {
  const ctx: MockContext = {
    ...parts,
    actor: () => parts.session.current(),
    requireActor: () => requireActor(parts.session.current()),
    requirePermission: (permission) =>
      requirePermission(requireActor(parts.session.current()), permission),
    requireVisible: (ownerEmployeeId, permissions) => {
      const actor = requireActor(parts.session.current());
      requireVisible(parts.db, actor, ownerEmployeeId, permissions);
      return actor;
    },
    scopeFor: (permissions) => {
      const actor = requireActor(parts.session.current());
      return { actor, scope: scopeFor(actor, permissions) };
    },
    isTeamMember: (employeeId) => {
      const actor = parts.session.current();
      return actor !== null && isTeamMember(parts.db, actor, employeeId);
    },
    teamMemberIds: () => {
      const actor = parts.session.current();
      return actor ? teamMemberIds(parts.db, actor) : new Set();
    },
    audit: (entry) => recordAudit(ctx, entry),
    notify: (recipients, message) => notify(ctx, recipients, message),
    transaction: (fn) => parts.db.transaction(fn),
  };
  return ctx;
}
