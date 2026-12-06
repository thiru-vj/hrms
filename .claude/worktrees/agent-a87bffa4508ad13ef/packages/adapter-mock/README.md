# @hrms/adapter-mock

Demo-mode adapter: in-browser mock DB, rules and permission guards implementing HrmsServices

Preset: `library`. See [docs/architecture/02-monorepo-structure.md](../../docs/architecture/02-monorepo-structure.md) for the dependency rules this package must follow.

## Layout

```
src/
├─ create-mock-services.ts  createMockServices / createMockAdapter / mockAdapterLoader
├─ context.ts               MockContext: what every service factory receives
├─ db/                      mock-db.ts (typed collections, transactions), persistence.ts
├─ engine/                  actor, guard, clock, latency, faults, query, ids, audit,
│                           notify, errors, views, with-engine
├─ services/                one <service>.mock.ts per HrmsServices key + index.ts (registry)
└─ testing/                 fixture dataset + createTestMockAdapter (`@hrms/adapter-mock/testing`)
```

## Implementing a service (feature agents)

Edit **only** `src/services/<service>.mock.ts`. Replace a `todo('method')` with a real
method. Do not touch `services/index.ts` or `create-mock-services.ts`: every method is
already wrapped in `withEngine` (latency, faults, DomainError → AppError, persistence).

Context helpers (`ctx`):

| Helper                                                                 | Use                                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `ctx.requireActor()`                                                   | signed-in actor or `unauthenticated`                                    |
| `ctx.requirePermission(perm)`                                          | actor holding `perm` or `forbidden`                                     |
| `ctx.scopeFor({ self, team, any })`                                    | `{ actor, scope: 'self' \| 'team' \| 'org' }` or `forbidden`            |
| `ctx.requireVisible(ownerId, { teamPerm, anyPerm })`                   | resource outside the scope → **`not_found`**                            |
| `ctx.teamMemberIds()` / `ctx.isTeamMember(id)`                         | direct reports of the actor                                             |
| `ctx.db.get/findById/getById/query`                                    | read (rows are frozen: never mutate them)                               |
| `ctx.db.insert/update/remove`                                          | write; `update(c, id, patch, { expectedVersion })` → `VERSION_CONFLICT` |
| `ctx.transaction(fn)`                                                  | all-or-nothing; rolls back on throw                                     |
| `ctx.audit({ action, entityType, entityId, before, after })`           | audit row (masked, channel WEB)                                         |
| `ctx.notify(userIds, { type, title, body, link })`                     | in-app notifications                                                    |
| `ctx.ids.next('lr')`, `ctx.ids.nextSequence('employeeCode')`           | new ids / counters                                                      |
| `ctx.clock.now() / nowIso() / today()`                                 | time; `today()` is in the org zone                                      |
| `listItems(rows, query, { search, filters, accessors, defaultSort })`  | the ListQuery pipeline (`engine/query.ts`)                              |
| `mockErrors.validation(field, msg)` / `mockErrors.of('LEAVE_OVERLAP')` | typed AppErrors                                                         |

Throw `DomainError` from `@hrms/domain` rules freely: it becomes the right `AppError`.

```ts
export function createDepartmentService(ctx: MockContext): DepartmentService {
  const todo = notImplemented('departments');
  return {
    list(query) {
      ctx.requirePermission('department:read');
      const page = listItems(ctx.db.get('departments'), query, {
        search: { q: query.q, fields: (d) => [d.name, d.code] },
        filters: [eq((d) => d.status, query.status)],
        accessors: { name: (d) => d.name, code: (d) => d.code },
        defaultSort: [{ field: 'name', direction: 'asc' }],
      });
      return Promise.resolve(page);
    },
    update(id, input) {
      ctx.requirePermission('department:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('departments', id);
          const { version, ...changes } = input;
          const after = ctx.db.update('departments', id, changes, { expectedVersion: version });
          ctx.audit({
            action: 'DEPARTMENT_UPDATED',
            entityType: 'DEPARTMENT',
            entityId: id,
            before,
            after,
          });
          return after;
        }),
      );
    },
    get: todo('get'),
    // …
  };
}
```

Tests: `createTestMockAdapter({ seed: () => createFixtureDataset({ leaveTypes: [...] }) })`
from `@hrms/adapter-mock/testing` gives memory storage, a fixed clock and no latency.
Add conformance suites for your service to `src/conformance.test.ts`.
