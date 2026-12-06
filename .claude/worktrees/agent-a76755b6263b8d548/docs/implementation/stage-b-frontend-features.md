# Stage B — Frontend Features (B11–B28)

Every feature batch follows the same **vertical slice inside the frontend**:

```
1. data-access   add/finish the service port methods
2. adapter-mock  implement them (rules from domain, guard permissions, paginate)
3. conformance   add the service's conformance tests (they will later run against REST too)
4. app-core      keys.ts / queries.ts / mutations.ts (with cache invalidation)
5. web feature   components, columns, schemas, page wiring
6. tests         component test(s) + domain/mock tests for any new rule
```

The REST implementation of these methods comes in Stage C (B30).

---

## B11 — Shared page primitives · M

**Depends on:** B10

**Create**

- `shared/components/`: `PageHeader`, `DataTable/` (TanStack Table + server pagination/sort + column visibility + row actions), `FilterBar`, `StatCard`, `ChartCard`, `EmptyState`, `ErrorState` (shows `correlationId`), `ConfirmDialog`, `FormDrawer`
- `shared/hooks/useUrlState.ts`
- `shared/hooks/useAppErrorToast.ts`

**Tasks**

- [x] `DataTable` takes a `Page<T>` and `ListQuery`. Its state is URL-synced through `useUrlState`, and it includes skeleton rows.
- [x] A form helper maps `AppError.fieldErrors` onto React Hook Form fields.

**Done when**

- [x] The design-system page demos the table with paginated fake rows from mock-data factories.

**Notes (deviations)**

- The gallery's sample rows are generated in `features/design-system/components/pagePrimitivesDemoData.ts`, not taken from `@hrms/mock-data`, because UI code may not import mock-data (ESLint boundary). A fake service there filters, sorts and pages them with data-access `paginate`, and adds latency plus slow, empty and failing modes. The gallery keeps its list state local rather than in the URL, so the page doesn't depend on the router. URL sync is covered by the `useUrlState` tests.
- `useUrlState.ts` exports `useListQueryState(config)` → `{ query, filters, activeFilterCount, setQuery, setFilter, setFilters, reset }`, plus the pure `parseListQueryState` / `serializeListQueryState`. **`page` is 1-based in the URL** (`?page=2`), while `query.page` stays 0-based like the ports. Values equal to their default are omitted, unmanaged params such as `?tab=` are kept, and `reset()` clears `q` and the filters but keeps size and sort. Filters are declared with `textFilter()` / `enumFilter([...], default?)`. Define the config at module scope.
- DataTable column ids are the server sort fields (`meta.sortField` overrides). Accessor columns are sortable by default (TanStack), so set `enableSorting: false` on fields the service can't sort. The `label` prop is required (region and caption name).
- Extra pieces: `QueryBoundary` + `LoadingState`, `StatePanel` (shared layout for Empty, Error and StatusScreen; `StatusScreen` gained optional `tone` and `footer`), `CorrelationId`, `shared/errors/getErrorCopy`, `useDebounce`, `useMediaQuery`, and barrels `@/shared/components`, `@/shared/hooks`, `@/shared/forms`.
- `applyFieldErrors` puts messages for unknown or unlisted fields under `root.server` (`SERVER_ERROR_KEY`). `useServerFormErrors` shows a toast when no field received an error.
- New web deps: `@hrms/data-access`, `@hrms/shared-utils`, `@tanstack/react-table` (catalog v9).

---

## B12 — Profile + self-service · S

**Depends on:** B11

**Ports**

- `me.get`
- `me.updateProfile` (allow-listed fields: phone, personal email, address, emergency contact)
- `me.changePassword` (the mock always validates the rules)
- `me.listSessions`, `me.revokeSession` (the mock returns the current device)

**UI**

- `/profile` with tabs: Overview, Edit, Security

**Done when**

- [ ] Edits persist across reloads in demo mode.
- [ ] Non-allow-listed fields are not editable, and the mock rejects them.

---

## B13 — Employees: list · M

**Depends on:** B11

**Ports**

- `employees.list({ q, departmentId, designationId, status, employmentType, managerId, page, size, sort })`

**Mock**

- Admin sees everyone.
- Manager sees direct reports only.
- Staff gets `forbidden`.

**UI**

- `/employees` with search (debounced), filters, sortable columns and avatar + name + code.
- Row action menu.

**Done when**

- [ ] The Manager persona only ever sees their team, even with a hand-edited URL.

---

## B14 — Employees: create / edit / detail / lifecycle · L

**Depends on:** B13, B15 (B15 can be done first if preferred)

**Ports**

- `employees.get`, `create`, `update` (with `version` → `conflict` on mismatch)
- `employees.activate`, `deactivate`
- `employees.assignManager`, `assignRoles`

**Domain**

- Validation: unique work email per organization; no manager cycles (A→B→A).

**UI**

- Multi-section form: Personal, Employment, Reporting, Access.
- `/employees/[id]` tabs: Overview, Attendance, Leave, Team. The Attendance and Leave tabs show placeholders until B18/B20.

**Done when**

- [ ] Creating an employee generates the next `EMP-xxxxx` code.
- [ ] Deactivating asks for confirmation and an exit date.
- [ ] A stale edit shows a conflict message with a reload option.

---

## B15 — Departments · M

**Depends on:** B11

**Ports**

- `departments.list`, `get`, `create`, `update`, `deactivate`
- `departments.assignHead`
- `departments.listMembers`

**Rules**

- A department cannot be deactivated while it has active members (the mock returns `conflict` with an explanation).
- The head must be an active employee.

**UI**

- List with head and member count; detail page with members; form drawer.

**Tasks**

- [x] Mock: list / listAll / get / create / update / deactivate / activate / assignHead / listMembers, with audit on every write.
- [x] Rules: unique code; optional parent, which must be active and must not create a cycle; the head must be a current employee (`EMPLOYEE_INACTIVE`); deactivate refused while active members **or active sub-departments** remain (`DEPARTMENT_HAS_ACTIVE_MEMBERS`, conflict).
- [x] Hooks in `app-core/features/departments`; `/departments` (table + tree, URL state) and `/departments/[id]` (overview, sub-departments, members table, change head, edit, deactivate).

**Done when**

- [x] Admin creates, edits, re-parents, deactivates and assigns heads; manager and staff read only (UI hidden, mock `forbidden`).

**Notes (deviations)**

- Port addition: `departments.headCandidates({ q?, limit? })` → active `EmployeeRef[]` (needs `department:manage`). The head picker uses it so it does not depend on the B13 employee directory.
- Cycles reuse `VALIDATION_ERROR` with a `parentId` field error (no new error code). Active sub-departments also block deactivation with `DEPARTMENT_HAS_ACTIVE_MEMBERS`; `details` carries `{ activeMembers, activeSubDepartments }`. Activating a child under an inactive parent is `INVALID_STATE_TRANSITION`.
- `memberCount` is derived from `employees` on every read (stored counts are ignored), so employee changes stay consistent.
- Renaming (code or name) cascades the `DepartmentRef` copies on employees and child departments; this bumps those employee rows' `version`.
- Assigning a new head sends that employee a `SYSTEM` notification linking to the department.
- `/departments?view=tree` is a pure display option (`useViewParam`), not a filter. The tree ignores the search box but honors the status filter.
- New pure rules in `@hrms/domain` (`rules/org`): `wouldCreateHierarchyCycle`, `descendantIds`, `buildTree` (also as `orgRules`).

---

## B16 — Designations · S

**Depends on:** B11

**Ports**

- CRUD + deactivate; `parentId` and `level`

**UI**

- Table, plus a hierarchy tree view toggle.

**Tasks**

- [x] Mock CRUD + activate / deactivate with audit; unique code, level 1–20, optional active parent without cycles; `employeeCount` derived from `employees`; code / title / level changes cascade the `DesignationRef` copies.
- [x] `/designations`: paged table (default sort: level desc, title) and a "Hierarchy" tree (`?view=tree`); form drawer and status confirm for admin.

**Done when**

- [x] Admin manages designations; everyone else reads.

**Notes (deviations)**

- Deactivating a designation held by current employees, or with active child designations, is refused with `INVALID_STATE_TRANSITION` (conflict) and `{ activeEmployees, activeChildren }` in `details`. There is no designation-specific code.
- The tree, status badge and view toggle are shared from `@/features/departments`.

---

## B17 — Holidays + work schedules · M

**Depends on:** B11

**Ports**

- `holidays.list(year)`, `create`, `update`, `delete`
- `schedules.list`, `create`, `update`
- `schedules.assign(employeeId, scheduleId, effectiveFrom)`

**UI**

- `/holidays`: year calendar plus list. Admin can edit; everyone else is read-only.
- `/settings/schedules`: admin only.

**Tasks**

- [x] Holidays mock: `list({ year, type? })` (array), `range`, `get`, `create`, `update`, `delete`; one holiday per date; audit on every write; a new holiday dated today or later sends `HOLIDAY_ANNOUNCED` to every active user.
- [x] Schedules mock: `list`, `get`, `create`, `update`, `assign`, `assignments`. Exactly one default schedule (marking one clears the others and sets `settings.defaultScheduleId`; the default cannot be un-marked directly). `assign` closes the open assignment the day before `effectiveFrom`, drops later ones, and updates `employee.workSchedule` when already in effect.
- [x] `/holidays`: year selector (`?year=`), 12-month calendar and list; admin add / edit / delete.
- [x] `/settings/schedules`: schedule cards (hours, grace, working days, employee count), create / edit drawer, "Make default".

**Done when**

- [ ] A new holiday immediately changes leave day counts in the B20 preview. _(Ready on the B17 side: holiday mutations invalidate `leaveKeys.all`, and the leave mock reads the `holidays` table. Check it once B20 lands.)_

**Notes (deviations)**

- Reads: holidays and schedules for every signed-in user; `schedules.assignments(employeeId)` for self, manager (team) and admin, with `not_found` outside the scope.
- Holiday mutations invalidate holidays, leave, attendance, dashboards and notifications. Schedule mutations invalidate schedules, employees, settings and attendance.
- No UI for `schedules.assign` yet. The hook `useAssignSchedule` is ready for the employee detail page (B14).
- Test fixture: opt-in `fixtureOrgExtras()` / `FIXTURE_ORG_IDS` in `@hrms/adapter-mock/testing` (two schedules, assignments, three holidays). The default fixture is unchanged.
- Conformance for this group lives in `adapter-mock/src/conformance.org.test.ts`.

---

## B18 — Attendance: check-in/out + my attendance · L

**Depends on:** B17

**Ports**

- `attendance.today()`, `checkIn()`, `checkOut()`
- `attendance.myHistory({ from, to })`
- `attendance.monthSummary(month)`

**Mock rules (from domain)**

- A second check-in returns `DUPLICATE_CHECK_IN`.
- A check-out without a check-in returns `NOT_CHECKED_IN`.
- `workDate` is derived in the employee's zone.
- Late and early flags are computed against the employee's schedule.

**UI**

- `CheckInCard` with a live timer and worked hours.
- Month calendar coloured by status (with text labels).
- History table.

**Done when**

- [ ] Check-in then check-out in demo mode updates the card, the calendar and the summary without a reload.

---

## B19 — Attendance: team, organization, corrections · L

**Depends on:** B18

**Ports**

- `attendance.team({ date })`, `organization({ date, departmentId, status })`
- `corrections.create`, `list({ scope })`, `approve`, `reject`

**UI**

- `/attendance/team`: Manager.
- `/attendance/organization`: Admin, with department filter and status chips.
- `/attendance/corrections`: my requests plus a review queue.

**Done when**

- [ ] An approved correction updates the employee's attendance record and recomputes the flags.

---

## B20 — Leave: balances, apply with preview, my requests · L

**Depends on:** B17

**Ports**

- `leave.types()`, `myBalances()`
- `leave.preview(input)` → `{ days, balanceBefore, balanceAfter, warnings }`
- `leave.apply(input)`, `myRequests(query)`, `get(id)`, `cancel(id, reason)`

**Mock rules**

- Overlap returns `LEAVE_OVERLAP`.
- Insufficient balance returns `INSUFFICIENT_LEAVE_BALANCE`.
- Applying reserves the days (`pending += d`).
- Cancelling releases or restores the days.

**UI**

- Balance cards.
- Apply drawer: type, dates, half-day sessions, reason. It shows a live preview as you type.
- Requests table with a status timeline.

**Done when**

- [ ] The balance numbers match ledger math in every flow: apply, cancel pending, cancel approved.

---

## B21 — Approvals workflow · L

**Depends on:** B20

**Ports**

- `approvals.pending(query)`, `history(query)`
- `leave.approve(id, comment)`, `leave.reject(id, comment)`

**Mock rules**

- Step 1 goes to the reporting manager, step 2 to any admin.
- Steps are skipped when there is no manager.
- No self-approval.
- Final approval deducts the days.
- Acting twice returns `INVALID_STATE_TRANSITION`.

**UI**

- `/approvals` queue with a detail panel showing the applicant's balance and team overlap.
- A reject dialog that requires a comment.
- History tab.

**Done when**

- [ ] The full journey works across personas: Staff applies, Manager approves, Admin approves, and Staff sees the request as APPROVED with the balance deducted.

---

## B22 — Leave calendar · M

**Depends on:** B21

**Ports**

- `leave.calendar({ from, to, scope: 'self' | 'team' | 'org' })`

**UI**

- Month grid and list toggle. Holidays are overlaid.
- The scope selector is limited by permissions.

---

## B23 — Dashboards · L

**Depends on:** B18–B21

**Ports**

- `dashboards.staff()`, `manager()`, `admin()`
- Each returns one aggregated view model, computed in the mock from the DB.

**UI**

- The three dashboards from doc 08 §3.
- Recharts inside `ChartCard`, using `--chart-*` tokens.
- Responsive grid with skeletons.

**Done when**

- [ ] The numbers agree with the underlying pages. For example, pending approvals on the dashboard equals the length of the approvals queue.

---

## B24 — Reports + CSV export · M

**Depends on:** B23

**Ports**

- `reports.run(type, filters)` → `Page<Row>`
- `reports.exportCsv(type, filters)` → `Blob`
- The mock builds the CSV with `shared-utils/csv`.

**Types**

- Employees, attendance (daily), attendance monthly, leave utilization, departments, availability.

**UI**

- Report catalogue → filters → preview table → export button.
- The Manager is scoped to their team.

---

## B25 — Notifications · M

**Depends on:** B21

**Ports**

- `notifications.list(cursor)`, `unreadCount()`, `markRead(id)`, `markAllRead()`

**Mock**

- Leave apply, approve and reject, and correction decisions **create notifications** for the right recipients.

**UI**

- Topbar bell with a badge (polls `unreadCount`), dropdown preview, `/notifications` page.

---

## B26 — Audit logs · M

**Depends on:** B14, B21

**Mock**

- Every mutating mock service writes an audit entry: actor, action, entity, before/after, correlationId, and `channel: 'WEB'`.

**Ports**

- `audit.list({ entityType, entityId, actorId, from, to, cursor })`

**UI**

- `/audit-logs`: Admin only. Filters plus a JSON diff viewer.

---

## B27 — Settings · M

**Depends on:** B20

**Ports**

- `settings.getCompany`, `updateCompany` (name, timezone, leave year start, weekend days)
- `leaveTypes.*`, `leavePolicies.*`

**UI**

- `/settings/*` tabs. Admin only.

**Done when**

- [ ] Changing the weekend days changes leave day counts and the attendance evaluation.

---

## B28 — Frontend hardening · L

**Depends on:** all of Stage B

**Tasks**

- [ ] Playwright e2e in demo mode, one journey per persona:
  - login → main task → logout
  - the full leave approval chain across three personas
- [ ] Component tests for every feature's key component (Testing Library).
- [ ] Accessibility: axe checks in Playwright, keyboard navigation through tables, dialogs and forms, and visible focus.
- [ ] Performance:
  - route-level code splitting; confirm the mock adapter is a separate chunk
  - `next build` has no errors
  - Lighthouse at least 90 on dashboard and login
- [ ] Polish error boundaries per route segment.
- [ ] Check every page with `?demoFault=server` and `?demoFault=slow` for graceful states.

**Done when**

- [ ] CI-equivalent `pnpm turbo run lint typecheck test test:e2e` is green.
- [ ] The app is fully demonstrable with no backend.
