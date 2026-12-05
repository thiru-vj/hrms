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

| Batch | Name                                                | Size | Status             |
| ----- | --------------------------------------------------- | ---- | ------------------ |
| B01   | Monorepo setup                                      | M    | ◐ (commit pending) |
| B02   | Design tokens + theming                             | M    | ☐                  |
| B03   | UI component library (ui-web)                       | L    | ☐                  |
| B04   | Web app skeleton + app shell                        | M    | ☐                  |
| B05   | Domain package: models, permissions, rules          | L    | ☐                  |
| B06   | Data-access ports + AppError + factory              | M    | ☐                  |
| B07   | Mock data generator + personas                      | L    | ☐                  |
| B08   | Mock adapter engine (DB, guard, latency)            | L    | ☐                  |
| B09   | App-core: session, mode, services, query            | M    | ☐                  |
| B10   | Login with Demo/Live selection + guards             | M    | ☐                  |
| B11   | Shared page primitives (DataTable, states)          | M    | ☐                  |
| B12   | Profile + self-service                              | S    | ☐                  |
| B13   | Employees: list, search, filters                    | M    | ☐                  |
| B14   | Employees: create / edit / detail / lifecycle       | L    | ☐                  |
| B15   | Departments                                         | M    | ☐                  |
| B16   | Designations                                        | S    | ☐                  |
| B17   | Holidays + work schedules                           | M    | ☐                  |
| B18   | Attendance: check-in/out + my attendance            | L    | ☐                  |
| B19   | Attendance: team, organization, corrections         | L    | ☐                  |
| B20   | Leave: balances, apply with preview, my requests    | L    | ☐                  |
| B21   | Approvals workflow                                  | L    | ☐                  |
| B22   | Leave calendar                                      | M    | ☐                  |
| B23   | Dashboards (staff / manager / admin)                | L    | ☐                  |
| B24   | Reports + CSV export                                | M    | ☐                  |
| B25   | Notifications                                       | M    | ☐                  |
| B26   | Audit logs                                          | M    | ☐                  |
| B27   | Settings (company, leave types, policies)           | M    | ☐                  |
| B28   | Frontend hardening: tests, a11y, e2e                | L    | ☐                  |
| B29   | OpenAPI contract (full) + codegen                   | L    | ☐                  |
| B30   | REST adapter + conformance                          | L    | ☐                  |
| B31   | Backend foundation                                  | L    | ☐                  |
| B32   | Tenancy + authentication                            | L    | ☐                  |
| B33   | Authorization + users/roles                         | M    | ☐                  |
| B34   | Org structure: departments, designations, employees | L    | ☐                  |
| B35   | Calendar: holidays + schedules                      | M    | ☐                  |
| B36   | Attendance                                          | L    | ☐                  |
| B37   | Leave + approvals                                   | L    | ☐                  |
| B38   | Notifications (async) + audit                       | L    | ☐                  |
| B39   | Dashboards + reports; go live                       | M    | ☐                  |
| B40   | CI/CD                                               | M    | ☐                  |
| B41   | Deployment + observability                          | M    | ☐                  |
| B42   | Documentation + portfolio polish                    | S    | ☐                  |
