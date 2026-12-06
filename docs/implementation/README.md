# Implementation Flow: Batch by Batch

This is the build plan. Work through it **one batch at a time, in order**. Each batch is small enough for one to three focused sessions and ends with something you can run and check.

**Order:** frontend first, running entirely in **demo mode** (no backend needed). Then the API contract and live adapter. Then a backend in any language. Then delivery.

```mermaid
flowchart LR
    A["Stage A<br/>Frontend foundation<br/>B01–B10"] --> B["Stage B<br/>Frontend features<br/>B11–B28"]
    B --> C["Stage C<br/>Contract + live adapter<br/>B29–B30"]
    C --> D["Stage D<br/>Backend (any language)<br/>B31–B39"]
    D --> E["Stage E<br/>Delivery<br/>B40–B42"]
    E --> F["Future<br/>Mobile · MCP · AI"]
```

| Stage                         | File                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------- |
| A — Frontend foundation       | [stage-a-frontend-foundation.md](stage-a-frontend-foundation.md)             |
| B — Frontend features         | [stage-b-frontend-features.md](stage-b-frontend-features.md)                 |
| C — Contract and live adapter | [stage-c-contract-and-live-adapter.md](stage-c-contract-and-live-adapter.md) |
| D — Backend                   | [stage-d-backend.md](stage-d-backend.md)                                     |
| E — Delivery and future       | [stage-e-delivery-and-future.md](stage-e-delivery-and-future.md)             |

## ▶ Where to continue (handoff, 2026-12-06)

**Status:** **Stages A and B are feature-complete (B01–B27).** Every demo service is implemented; no `todo()` stubs are left. **Next: B28 (frontend hardening), then Stage C (B29–B30).**

**Branch:** the finished work (B01–B27) is on **`feat/frontend`**, and it moves to **`dev`** for continued development. See [development-workflow.md](../development-workflow.md) §2 for the one-time merge and push steps, and §3 for the per-batch flow.

**What works now**

```bash
pnpm install
pnpm check                      # lint + typecheck + test + format check: all green
pnpm --filter web dev           # http://localhost:3000
```

- **Login works in Demo mode.** `/login` shows the Demo / Live selector. Demo shows three persona cards; clicking one signs in. Live validates the form and then explains that the live backend isn't configured yet (Stage C).
- **Signed-in shell:**
  - The sidebar is filtered by the persona's permissions. Staff sees no Employees or Audit.
  - Opening an admin URL as Staff shows the 403 screen.
  - Reloading keeps the session.
  - The user menu has Switch mode, Reset demo data and Log out.
  - The demo banner and mode badge are shown.
- **Pages:** every page is still a "Coming in BNN" placeholder, which the feature batches replace.
- **Design system:** `/_dev/design-system` shows every UI component, the page primitives (DataTable, FilterBar, StatCard, ErrorState, ConfirmDialog, FormDrawer …) and the tokens, in light and dark.
- **Fault testing:** add `?demoFault=network|server|slow` to any URL to test error and loading states in Demo mode.

**How to build a feature (the B12–B27 slice)**

1. **Port:** the port already exists in `packages/data-access/src/services/<service>.service.ts`. Add methods only if needed.
2. **Demo implementation:** edit **only** `packages/adapter-mock/src/services/<service>.mock.ts`, replacing each `todo('method')`. See [`packages/adapter-mock/README.md`](../../packages/adapter-mock/README.md): `ctx` gives guards, scope, audit, notify, transactions and the `listItems` paging helpers.
3. **Hooks:** edit **only** `packages/app-core/src/features/<feature>/` (`queries.ts` and `mutations.ts` with `useAppQuery` / `useAppMutation`; `keys.ts`). See [`packages/app-core/README.md`](../../packages/app-core/README.md).
4. **UI:** build it in `apps/web/src/features/<feature>/` and make the route file in `apps/web/src/app/(workspace)/…/page.tsx` thin.
   - **List pages:** `useListQueryState` + FilterBar + DataTable (wrap the component in `<Suspense>`, because it reads search params).
   - **Detail pages:** `QueryBoundary`.
   - **Forms:** FormDrawer + RHF + `@hrms/validation` + `useServerFormErrors`.
   - **Confirmations:** ConfirmDialog (with `reason` for reject or deactivate).
   - The full skeleton is in the B11 notes in [stage-b](stage-b-frontend-features.md).
5. **Routes:** if a feature adds a route needing a different permission, add a rule in `apps/web/src/shell/navigation.ts` (`requiredPermissionForPath`).
6. **Tests:**
   - Mock-service tests use `createTestMockAdapter()` from `@hrms/adapter-mock/testing`.
   - Component tests use `renderWithServices` (`apps/web/src/test/services-harness.tsx`) with `vi.mock('next/navigation', () => import('@/test/next-navigation-mock'))`.
   - Test files are allowed to import `@hrms/adapter-mock/testing` (only that entry point).

The deviation notes under each batch in [stage-a](stage-a-frontend-foundation.md) and [stage-b](stage-b-frontend-features.md) record where the built API differs from the original plan. Examples:

- `holidays.list` returns an array.
- `notify` takes `link`.
- The Badge prop is `tone`.
- `?page=` in the URL is 1-based, while `query.page` is 0-based.
- The 403 screen renders in place.

**Open TODO markers in code** (search for `TODO(B`)

| Marker      | Where             | What                                        |
| ----------- | ----------------- | ------------------------------------------- |
| `TODO(B28)` | `app/error.tsx`   | Error reporting                             |
| `TODO(B30)` | `lib/services.ts` | Plug in the REST adapter loader (live mode) |

**Known issues / for B28 (hardening)**

- **E2E (Playwright): all 7 tests pass** (smoke + demo login journey, run 2026-12-06 against the production build). On Windows the run then **hangs in teardown** until the global timeout (exit code 1) because the `next start` server isn't stopped. Launching Next directly with `node` didn't help. For now: run with `--global-timeout`, read the "N passed" line, and stop the process on port 3000. B28 should fix this properly (e.g. a global setup/teardown that owns the server process, or start the server separately with `reuseExistingServer`).
- The ui-web `Checkbox` looks faint in both themes; give it a stronger border.

**Stage B follow-ups, done in the last wave:**

- Both open Done-when checks: a new holiday, or a change to weekend days, changes the leave day count and the attendance evaluation.
- The employee detail page has real Attendance and Leave tabs and schedule assignment.
- The attendance board's department filter now uses the departments list.
- The leave calendar follows the company week start.

**Known gaps (pick up in B28 or later)**

- **Nothing has been clicked through yet.** Every page is covered only by component tests and the build; nobody has opened them in `next dev`. Start B28 with a manual pass as each persona, in light and dark.
- **Dashboard refresh:** dashboards don't refetch after employee changes or after notifications are marked read. They catch up after the 30 s cache window.
- **Weekend changes:** changing weekend days doesn't recompute past attendance records that already exist (there is no recalculation job). Only days with no record, new check-ins and open days change.
- **Week start:** the attendance month calendar still starts weeks on Monday. Only the leave calendar follows `weekStartsOn`.
- **Leave day counting** uses the org weekend days and every holiday, not per-employee schedules.
- **Admin overrides:** an admin override of a manager step stays in the manager's queue.
- **No sidebar badges:** there are no pending-count badges in the sidebar, because `NavItem` has no badge slot.
- **Chart colours:** the two dark-theme chart tokens (teal, amber) are brighter than the dataviz colour check allows. Revisit them with the design tokens.
- **Test timeouts:** under a full parallel `pnpm test`, heavy suites used to time out at random. The shared Vitest preset now allows 20 s per test, and the web Testing Library allows a 5 s wait. If flakes come back, look for slow mock work rather than raising the limits again.

**Ports and models added during Stage B.** Stage C (B29 OpenAPI, B30 REST adapter) must cover these:

- `employees.lookups()`
- `departments.headCandidates()`
- `audit.listActors()`
- `reports.summary()`
- New fields on the dashboard models: `packages/domain/src/models/dashboard.ts`
- The audit enums `AuditAction.REPORT_EXPORTED` and `AuditEntityType.REPORT`

**Demo data facts** (from B07; useful when testing)

- Personas:
  - Admin: Alex Morgan, `alex.morgan@lumenworks.demo`
  - Manager: Sam Patel, with 6 direct reports
  - Staff: Jordan Lee, who reports to Sam
- There are **3 admins**, because one person can't decide twice on the same leave request.
- Pending leave: 8 at the manager step and 9 at the admin step.
- Dates are relative to today. Jordan has no check-in today; Sam is already checked in.
- Weekends and holidays have no attendance record. Absence and full-day leave produce a `SYSTEM` record.

**Environment gotchas**

- Run pnpm as `corepack pnpm` if plain `pnpm` fails. The PowerShell profile function handles this in PowerShell.
- **`@types/node` is pinned by an `overrides` entry** in `pnpm-workspace.yaml`. Don't remove it: two versions produce two vitest instances and break jest-dom matcher types.
- Commit messages must be Conventional Commits. The hook rejects `merge:`; use `chore(repo): merge …`.
- `next dev` may generate `apps/web/AGENTS.md`. Delete it and don't commit it.
- Playwright on Windows: browser start-up is slow, and the runner sometimes doesn't exit after `next start`. Stop the leftover process on port 3000.
- If you use parallel agents again:
  - their git worktrees start from `main`, so reset each to `feat/frontend` first
  - lockfile merge conflicts: keep ours (`git checkout --ours pnpm-lock.yaml`), then `pnpm install`
  - `apps/web/package.json` conflicts: keep the union of both dependency lists

**Suggested order from here**

1. **B28, frontend hardening:**
   - a manual pass per persona
   - Playwright journeys per persona, and the fix for the Windows teardown hang
   - a11y (axe) and performance
   - the checkbox contrast
   - the known gaps above
2. **Stage C:** B29 (the full OpenAPI contract, including the ports added in Stage B) and B30 (the REST adapter and conformance).
3. **Stage D:** a backend in any language.

## How to work a batch

1. Read the batch: **Goal → Depends on → Create → Tasks → Done when**.
2. Create a branch `batch/BNN-short-name`.
3. Tick the task boxes in the stage file as you go.
4. Check every **Done when** item yourself (run it, click it).
5. Run `pnpm lint && pnpm typecheck && pnpm test`. Everything must be green.
6. Commit, merge, and update the tracker below.

Size guide: **S** ≈ half a day, **M** ≈ one day, **L** ≈ two to three days.

## Standing rules (apply to every batch)

- UI never imports adapters, `mock-data`, DTOs, `fetch` or axios. It uses `app-core` hooks and `domain` models only.
- Every new data operation follows the same order:
  1. add it to the port in `data-access`
  2. implement it in `adapter-mock`
  3. add a hook in `app-core`
  4. build the UI
  5. (in Stage C) implement it in `adapter-rest`
- Every screen has loading, empty and error states, and works in light and dark themes.
- Every list is paginated, sortable and filterable through the service, with state in the URL.
- Permissions are checked in the mock adapter (as the backend would) **and** hidden in the UI for UX.
- Pure rules in `domain` get unit tests. Each finished feature gets at least one component test.
- Colors come from tokens only. Hex values and Tailwind palette classes are not allowed in components.

## Progress tracker

| Batch | Name                                                | Size | Status                            |
| ----- | --------------------------------------------------- | ---- | --------------------------------- |
| B01   | Monorepo setup                                      | M    | ✅ done                           |
| B02   | Design tokens + theming                             | M    | ✅ done                           |
| B03   | UI component library (ui-web)                       | L    | ✅ done                           |
| B04   | Web app skeleton + app shell                        | M    | ✅ done                           |
| B05   | Domain package: models, permissions, rules          | L    | ✅ done                           |
| B06   | Data-access ports + AppError + factory              | M    | ✅ done                           |
| B07   | Mock data generator + personas                      | L    | ✅ done                           |
| B08   | Mock adapter engine (DB, guard, latency)            | L    | ✅ done                           |
| B09   | App-core: session, mode, services, query            | M    | ✅ done (web wiring moved to B10) |
| B10   | Login with Demo/Live selection + guards             | M    | ✅ done                           |
| B11   | Shared page primitives (DataTable, states)          | M    | ✅ done                           |
| B12   | Profile + self-service                              | S    | ✅ done                           |
| B13   | Employees: list, search, filters                    | M    | ✅ done                           |
| B14   | Employees: create / edit / detail / lifecycle       | L    | ✅ done                           |
| B15   | Departments                                         | M    | ✅ done                           |
| B16   | Designations                                        | S    | ✅ done                           |
| B17   | Holidays + work schedules                           | M    | ✅ done                           |
| B18   | Attendance: check-in/out + my attendance            | L    | ✅ done                           |
| B19   | Attendance: team, organization, corrections         | L    | ✅ done                           |
| B20   | Leave: balances, apply with preview, my requests    | L    | ✅ done                           |
| B21   | Approvals workflow                                  | L    | ✅ done                           |
| B22   | Leave calendar                                      | M    | ✅ done                           |
| B23   | Dashboards (staff / manager / admin)                | L    | ✅ done                           |
| B24   | Reports + CSV export                                | M    | ✅ done                           |
| B25   | Notifications                                       | M    | ✅ done                           |
| B26   | Audit logs                                          | M    | ✅ done                           |
| B27   | Settings (company, leave types, policies)           | M    | ✅ done                           |
| B28   | Frontend hardening: tests, a11y, e2e                | L    | ▶ next                            |
| B29   | OpenAPI contract (full) + codegen                   | L    | ☐                                 |
| B30   | REST adapter + conformance                          | L    | ☐                                 |
| B31   | Backend foundation                                  | L    | ☐                                 |
| B32   | Tenancy + authentication                            | L    | ☐                                 |
| B33   | Authorization + users/roles                         | M    | ☐                                 |
| B34   | Org structure: departments, designations, employees | L    | ☐                                 |
| B35   | Calendar: holidays + schedules                      | M    | ☐                                 |
| B36   | Attendance                                          | L    | ☐                                 |
| B37   | Leave + approvals                                   | L    | ☐                                 |
| B38   | Notifications (async) + audit                       | L    | ☐                                 |
| B39   | Dashboards + reports; go live                       | M    | ☐                                 |
| B40   | CI/CD                                               | M    | ☐                                 |
| B41   | Deployment + observability                          | M    | ☐                                 |
| B42   | Documentation + portfolio polish                    | S    | ☐                                 |
