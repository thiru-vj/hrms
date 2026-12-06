import type { MeService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { toCurrentUser } from '../engine/views';
import { notImplemented } from './not-implemented';

/**
 * `me` in demo mode. `get` is implemented (B08); the profile and security methods land in
 * B12. Identity always comes from the session, never from arguments.
 */
export function createMeService(ctx: MockContext): MeService {
  const todo = notImplemented('me');
  return {
    get() {
      const actor = ctx.requireActor();
      return Promise.resolve(toCurrentUser(actor.user, actor.employee, ctx.db.data));
    },
    getProfile: todo('getProfile'),
    updateProfile: todo('updateProfile'),
    changePassword: todo('changePassword'),
    listSessions: todo('listSessions'),
    revokeSession: todo('revokeSession'),
  };
}
