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

**Status:** Stage A is done up to **B09**. **B10 is next**, then B11.

**Branch:** all work is on local branch **`feat/frontend`** (not pushed). `main` still holds only the first `.gitignore` commit. Push or merge `feat/frontend` when you're ready.

**What works now**

```bash
pnpm install
pnpm check                      # lint + typecheck + test (34 tasks) + format check: all green
pnpm --filter web dev           # http://localhost:3000
```

- `localhost:3000` shows the full app shell: sidebar, topbar, ⌘K palette, theme switch and breadcrumbs. Every route exists as a "Coming in BNN" placeholder.
- `/_dev/design-system` shows every UI component and token, in light and dark.
- Login is still a placeholder (B10), so there is no session yet and nav filtering is off.
- The demo backend (`@hrms/adapter-mock`) already boots on the generated dataset, and personas can log in (tested in `packages/adapter-mock/src/real-dataset.test.ts`). It just isn't wired into the web app yet; that is the first task of B10.

**Read before implementing features**

- [`packages/adapter-mock/README.md`](../../packages/adapter-mock/README.md): how to implement a service in demo mode. You edit only `src/services/<service>.mock.ts`; guards, audit, notify, transactions and list helpers come from `ctx`.
- [`packages/app-core/README.md`](../../packages/app-core/README.md): how to add queries/mutations. You edit only `src/features/<feature>/`.
- The deviation notes under each batch in [stage-a](stage-a-frontend-foundation.md). They record where the built API differs from the original plan (e.g. `holidays.list` returns an array; `notify` takes `link`; Badge prop is `tone`).

**Open TODO markers in code** (search for `TODO(B`)

| Marker             | Where                                                                                  | What                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `TODO(B09)`        | `RootProviders.tsx`, `AppShell.tsx`, `ModeBadge.tsx`, `DemoModeBanner.tsx`             | Services/session wiring, permission filtering, mode from session. Done in B10                                        |
| `TODO(post-merge)` | `config/env.ts`, `shell/navigation.ts`, `app/page.tsx`                                 | Use `DataMode` from app-core and `Permission` from domain; the root redirect goes through the AuthGuard. Done in B10 |
| `TODO(B10)`        | `(workspace)/layout.tsx`, `AppShell.tsx`, `UserMenu.tsx`, login / forgot / reset pages | AuthGuard, session user, Switch mode / Reset demo / Log out                                                          |
| `TODO(B11)`        | `shared/components/StatusScreen.tsx`                                                   | Shared page primitives                                                                                               |
| `TODO(B25)`        | `shell/Topbar.tsx`                                                                     | Unread notification badge                                                                                            |
| `TODO(B28)`        | `app/error.tsx`                                                                        | Error reporting                                                                                                      |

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

**Suggested order from here.** These are the same waves as before; they can be parallelized because every feature only touches its own files:

1. **B10 + B11** (login, guards, wiring; DataTable and page states). This unblocks all features.
2. **Features in parallel:**
   - B12–B14: profile, employees
   - B15–B17 + B27: org structure, calendar, settings
   - B18–B19: attendance
   - B20–B22: leave, approvals, calendar
   - B25–B26: notifications, audit
   - B23–B24: dashboards, reports
3. **B28:** hardening, then Stage C.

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
| B10   | Login with Demo/Live selection + guards             | M    | ▶ next                            |
| B11   | Shared page primitives (DataTable, states)          | M    | ☐                                 |
| B12   | Profile + self-service                              | S    | ☐                                 |
| B13   | Employees: list, search, filters                    | M    | ☐                                 |
| B14   | Employees: create / edit / detail / lifecycle       | L    | ☐                                 |
| B15   | Departments                                         | M    | ☐                                 |
| B16   | Designations                                        | S    | ☐                                 |
| B17   | Holidays + work schedules                           | M    | ☐                                 |
| B18   | Attendance: check-in/out + my attendance            | L    | ☐                                 |
| B19   | Attendance: team, organization, corrections         | L    | ☐                                 |
| B20   | Leave: balances, apply with preview, my requests    | L    | ☐                                 |
| B21   | Approvals workflow                                  | L    | ☐                                 |
| B22   | Leave calendar                                      | M    | ☐                                 |
| B23   | Dashboards (staff / manager / admin)                | L    | ☐                                 |
| B24   | Reports + CSV export                                | M    | ☐                                 |
| B25   | Notifications                                       | M    | ☐                                 |
| B26   | Audit logs                                          | M    | ☐                                 |
| B27   | Settings (company, leave types, policies)           | M    | ☐                                 |
| B28   | Frontend hardening: tests, a11y, e2e                | L    | ☐                                 |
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
