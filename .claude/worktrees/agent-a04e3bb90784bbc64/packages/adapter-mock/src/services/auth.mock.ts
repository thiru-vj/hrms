import type { AuthService } from '@hrms/data-access';
import { AppError } from '@hrms/data-access';
import { PERSONA_KEYS } from '@hrms/domain';
import type { AuthSession, PersonaKey, SessionId } from '@hrms/domain';
import { DEMO_PERSONAS, DEMO_PERSONA_BY_KEY } from '@hrms/mock-data';
import type { MockContext } from '../context';
import { buildSessionRow } from '../engine/actor';
import type { Actor } from '../engine/actor';
import { mockErrors } from '../engine/errors';
import { toCurrentUser } from '../engine/views';

const PASSWORD_NOT_SUPPORTED =
  'Password sign-in is not available in demo mode. Pick a demo persona instead, or switch to live mode.';

export function toAuthSession(ctx: MockContext, actor: Actor): AuthSession {
  return {
    mode: 'demo',
    user: toCurrentUser(actor.user, actor.employee, ctx.db.data),
    expiresAt: null,
  };
}

/** Demo sign-in: persona cards, no passwords (doc 11 §5.4). */
export function createAuthService(ctx: MockContext): AuthService {
  const endCurrentSession = async (): Promise<void> => {
    const stored = ctx.session.stored();
    if (!stored) return;
    const row = ctx.db.findById('sessions', stored.sessionId);
    if (ctx.actor() && row?.revokedAt === null) {
      ctx.transaction(() => {
        ctx.db.update('sessions', row.id, { revokedAt: ctx.clock.nowIso() });
        ctx.audit({ action: 'LOGOUT', entityType: 'SESSION', entityId: row.id });
      });
    }
    await ctx.session.signOut();
  };

  return {
    listPersonas: () =>
      Promise.resolve(
        DEMO_PERSONAS.map((p) => ({ ...p, roles: [...p.roles], highlights: [...p.highlights] })),
      ),

    async loginAsPersona(key: PersonaKey) {
      if (!PERSONA_KEYS.includes(key)) {
        throw mockErrors.validation('persona', `Unknown demo persona "${key}".`);
      }
      const persona = DEMO_PERSONA_BY_KEY[key];
      const user = ctx.db.findById('users', persona.userId);
      if (!user) {
        throw new AppError(
          'not_found',
          'NOT_FOUND',
          'This demo persona is missing from the demo data. Reset the demo data and try again.',
          { details: { persona: key } },
        );
      }
      if (user.status !== 'ACTIVE') throw new AppError('unauthenticated', 'ACCOUNT_LOCKED');

      await endCurrentSession();
      const sessionId = ctx.ids.next('ses') as SessionId;
      await ctx.session.signIn({ userId: user.id, sessionId });
      try {
        ctx.transaction(() => {
          ctx.db.insert('sessions', buildSessionRow(user.id, sessionId, ctx.clock.now()));
          ctx.db.update('users', user.id, { lastLoginAt: ctx.clock.nowIso() });
          ctx.audit({
            action: 'LOGIN',
            entityType: 'USER',
            entityId: user.id,
            entityLabel: user.displayName,
          });
        });
      } catch (error) {
        await ctx.session.signOut();
        throw error;
      }
      return toAuthSession(ctx, ctx.requireActor());
    },

    login: () => Promise.reject(mockErrors.notSupported(PASSWORD_NOT_SUPPORTED)),
    forgotPassword: () => Promise.reject(mockErrors.notSupported(PASSWORD_NOT_SUPPORTED)),
    resetPassword: () => Promise.reject(mockErrors.notSupported(PASSWORD_NOT_SUPPORTED)),

    logout: endCurrentSession,

    async getSession() {
      const actor = ctx.actor();
      if (actor) return toAuthSession(ctx, actor);
      // A stored session whose user or session row is gone (reset, revoked) is cleared.
      if (ctx.session.stored()) await ctx.session.signOut();
      return null;
    },
  };
}
