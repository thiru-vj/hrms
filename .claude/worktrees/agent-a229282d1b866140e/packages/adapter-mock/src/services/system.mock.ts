import type { SystemService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { buildSessionRow } from '../engine/actor';

/** Demo-mode system operations. */
export function createSystemService(ctx: MockContext): SystemService {
  return {
    getDataMode: () => 'demo',

    /**
     * Wipe and re-seed the mock DB. The session survives when its user exists in the new
     * data (the persona ids are stable), otherwise the caller is signed out.
     */
    async resetDemoData() {
      const stored = ctx.session.stored();
      ctx.db.replace(ctx.seed());
      if (!stored) return;
      const user = ctx.db.findById('users', stored.userId);
      if (user?.status !== 'ACTIVE') {
        await ctx.session.signOut();
        return;
      }
      ctx.transaction(() => {
        if (!ctx.db.findById('sessions', stored.sessionId)) {
          ctx.db.insert('sessions', buildSessionRow(user.id, stored.sessionId, ctx.clock.now()));
        }
        ctx.audit({
          action: 'DEMO_DATA_RESET',
          entityType: 'ORGANIZATION',
          entityId: ctx.db.data.organization.id,
          entityLabel: ctx.db.data.organization.name,
        });
      });
    },
  };
}
