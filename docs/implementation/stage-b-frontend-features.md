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

- [x] Edits persist across reloads in demo mode.
- [x] Non-allow-listed fields are not editable, and the mock rejects them.

**Notes (deviations)**

- Also implemented `me.getProfile` (the full own `Employee`). `updateProfile` rejects any key outside `SELF_EDITABLE_EMPLOYEE_FIELDS` + `version` with `VALIDATION_ERROR` on that field, validates the values (phone, email, address, emergency contact) and checks `version`. Audit `PROFILE_UPDATED`.
- `changePassword`: demo users have no stored password, so any non-empty current password is accepted. The policy is checked (12–128 characters, different from the current one), `PASSWORD_CHANGED` is audited (no secrets) and the user is notified. The Security tab says this in demo mode.
- `revokeSession` refuses the current session (`VALIDATION_ERROR`: use Log out). Another user's session or an unknown id is `not_found`. Audit `SESSION_REVOKED`.
- The tab lives in the URL (`?tab=edit|security`). Address and emergency contact are optional groups: all blank → `null`, any value → the whole group is validated.
- Hooks: `useMyProfile`, `useMySessions`, `useUpdateProfile`, `useChangePassword`, `useRevokeSession`.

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

- [x] The Manager persona only ever sees their team, even with a hand-edited URL.

**Notes (deviations)**

- **New port method `employees.lookups()`** → `{ departments, designations, schedules }` (active refs, sorted by name), needing `employee:read:team`. The directory filters and the employee form use it, so they don't depend on the departments, designations and schedules services (other batches). Stage C must add `GET /employees/lookups`, or switch the UI to those services.
- The mock requires `employee:read:team` (Staff → `forbidden`). `employee:read:any` gives the whole org; otherwise the actor's direct reports. Filters run inside that scope, so `?departmentId=` or `managerId` can't widen it. Search covers name, code and work email. The default sort is last name, then first name; `employeeCode` sorts numerically.
- The data-access paging conformance suite now runs against `employees.list`, plus AppError probes (staff list, out-of-scope get, a non-allow-listed profile field), in `adapter-mock/src/conformance.test.ts`.
- `adapter.test.ts` lists the implemented `me` and `employees` methods. Its `checked > 90` guard became `> 0`, because the count shrinks with every Stage B batch.
- Row actions: View, Edit, Deactivate / Reactivate (by permission and status). Managers don't see the Manager column by default.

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

- [x] Creating an employee generates the next `EMP-xxxxx` code.
- [x] Deactivating asks for confirmation and an exit date.
- [x] A stale edit shows a conflict message with a reload option.

**Notes (deviations)**

- Create and edit are full pages (`/employees/new`, `/employees/[id]/edit`), not drawers. Edit saves `update`, then calls `assignManager` / `assignRoles` only when those changed (each with the new version). The work schedule is chosen on create only; re-assignment belongs to `schedules.assign`.
- Create: the code is the next one after the highest existing `EMP-` code (the `employeeCode` sequence is kept in step). It also creates a `PENDING_ACTIVATION` user account and, when a schedule is chosen, a schedule assignment. It audits `EMPLOYEE_CREATED` and notifies the manager (`EMPLOYEE_ONBOARDED`). A duplicate work email (any case, across employees and users) → `EMAIL_ALREADY_EXISTS` on `workEmail`, shown on the field. Managers must be ACTIVE or ON_NOTICE (`EMPLOYEE_INACTIVE`).
- Update also syncs the user's email and display name, and the `manager` refs held by direct reports. Department heads and the department / designation counts are **not** updated (group B owns those tables).
- Lifecycle: deactivate takes a status (ON_NOTICE / INACTIVE / TERMINATED), an exit date and a required reason (recorded in the audit `changes`). INACTIVE and TERMINATED disable the user and revoke their sessions. Nobody can deactivate themselves. Activate clears the exit date and re-enables the user. A wrong state → `INVALID_STATE_TRANSITION`. Both actions use `employee:deactivate`.
- `assignManager` checks for cycles with the domain rule (error on `managerId`) and notifies the new manager. `assignRoles` needs `user:assign-roles` and updates the user too; an admin can't drop their own ADMIN role.
- Detail tabs: Overview, Job, Reporting line (manager plus paged direct reports via `employees.team`), Attendance, Leave. The last two link to the attendance and leave pages until per-employee views exist. The tab lives in `?tab=`.
- Hooks: `useEmployees`, `useEmployee`, `useEmployeeTeam`, `useEmployeeLookups`, `useCreateEmployee`, `useUpdateEmployee`, `useActivateEmployee`, `useDeactivateEmployee`, `useAssignManager`, `useAssignRoles`. They all invalidate `employeeKeys.all` and `meKeys.all`.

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

- [x] A new holiday immediately changes leave day counts in the B20 preview. _(Proved in B27: `settings.mock.test.ts` › "B17 open check" creates a holiday on Wed 16 Dec and the Mon–Fri preview drops from 5 to 4 days. Holiday mutations invalidate `leaveKeys.all`, so an open preview refetches.)_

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

- [x] Check-in then check-out in demo mode updates the card, the calendar and the summary without a reload. (Covered by `features/attendance/attendance.test.tsx` and the app-core hook test.)

**Notes (deviations)**

- The ports, mock and hooks for B18 and B19 were built together. The shared read model is in `adapter-mock/src/services/attendance.support.ts`, which both `attendance.mock.ts` and `corrections.mock.ts` use. It holds schedule resolution (dated assignment → `employee.workSchedule` → `settings.defaultScheduleId` → the `isDefault` schedule), holiday and approved-leave lookups, and day derivation. It reads the B17 tables directly.
- **Memoization:** the indexes (records, holidays, schedules, assignments, approved leave, pending corrections) are memoized on the identity of the frozen DB collections. "Today per zone" and the re-evaluation of open records are memoized per minute. Stored evaluations are trusted; only an open day (checked in, not out, not yet flagged) is re-evaluated on read, so its `missingCheckout` flips once the day is over. A test runs the org board over the generated 48-employee dataset.
- **Day status:** past working days without a record are `ABSENT`. Today without a check-in, future days, and days outside employment are `null` ("Not marked"). Month `workingDays` counts days up to and including today, so today lowers the rate until you check in.
- **Check-out** also accepts yesterday's open record when its schedule crosses midnight. `idempotencyKey` is ignored in the mock.
- **The live clock** anchors to `serverNow` (the demo clock) and shows time in the employee's zone (their own, else the organization's).
- `/attendance?month=YYYY-MM` keeps the month in the URL. The history table is client-side, because `myHistory` returns an array of days.
- `employeeHistory` / `employeeMonthSummary` (manager: team; admin: anyone; else `not_found`) and the hooks `useEmployeeAttendanceHistory` / `useEmployeeMonthSummary` are ready for the B14 employee Attendance tab. `AttendanceCalendar` and `MonthSummaryStats` are exported from `@/features/attendance`.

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

- [x] An approved correction updates the employee's attendance record and recomputes the flags. The mock re-evaluates the record with `evaluateDay` and sets `source: CORRECTION`. Covered by `corrections.mock.test.ts` and the CorrectionsPage component test.

**Notes (deviations)**

- **Boards:** `team` / `organization` return one row per employee who is on the books that day. `counts` cover the searched (and department-filtered) population before the status chip is applied. The chips are `ATTENDANCE_FILTERS`, including the derived `LATE` and `NOT_MARKED`. The default date is the server's today (`attendance.today().date`).
- **Department filter:** the options come from the unfiltered org board (size 100), because the departments service (B15) was being built in parallel. Marked `TODO(B15)`: switch to the departments list.
- **Corrections rules:**
  - A request is only for a past day (`workDate < today`) on which the requester was employed.
  - It needs at least one time, check-out after check-in, and a reason of 500 characters or fewer.
  - A second pending request for the same day returns `INVALID_STATE_TRANSITION`.
  - A time left empty keeps the recorded one. If the day has no check-in, one must be given.
- **Review scope:**
  - The manager reviews direct reports. An admin (`attendance:read:any` + review) reviews anyone.
  - The review queue never contains the reviewer's own requests.
  - Deciding on your own request returns `SELF_APPROVAL_NOT_ALLOWED`. A request out of scope returns `not_found`. Deciding twice returns `INVALID_STATE_TRANSITION`. A stale `version` returns `VERSION_CONFLICT`, and the record change is rolled back.
  - Reject requires a comment.
- **Audit and notifications:**
  - Every mutation is audited: `ATTENDANCE_CHECKED_IN/OUT` and `CORRECTION_REQUESTED/APPROVED/REJECTED/CANCELLED`.
  - Approval writes two entries with one `correlationId`: the request and the `ATTENDANCE_RECORD`.
  - Submitting notifies the reviewer: the manager, else every admin. Decisions notify the requester. Each notification links to `CORRECTION_REQUEST`.
- **Corrections page:** the tab is in `?view=review`, and only reviewers see it. The requester can withdraw (`cancel`) a pending request.
- **Tests:** the test fixture for groups C is `createAttendanceFixture()` in `adapter-mock/src/testing/attendance-fixture.ts`, exported from `@hrms/adapter-mock/testing`. It is a separate file, so it doesn't collide with `fixture.ts`.
- **Shared test file:** `adapter.test.ts` "not implemented" test now lists `attendance` / `corrections` as implemented. Its threshold was lowered from `> 90` to `> 0` because it shrinks as Stage B lands.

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

- [x] The balance numbers match ledger math in every flow: apply, cancel pending, cancel approved.

**Notes (deviations)**

- All four leave services (`leave`, `approvals`, `leaveTypes`, `leavePolicies`) are implemented in the mock, plus their app-core hooks. The Settings UI for types and policies stays in B27 (hooks `useAllLeaveTypes`, `useCreateLeaveType`, `useLeavePolicies`, `useUpdateLeavePolicy`, … are ready).
- Shared mapping code lives in `adapter-mock/src/services/leave.shared.ts` (row ↔ domain workflow, balance writes + ledger rows, `assessFor`). Every balance change goes through `rules/leave/balance` and writes ledger rows; tests assert `replayLedger(ledger) === balance` after every flow.
- Day counting uses the organization `settings.weekendDays` and every row of `holidays` (same as the seed), not per-employee schedules.
- A request in a leave year without a balance row (e.g. January while it is December) opens that balance with a `GRANT` of the policy's annual entitlement (no carry-forward). A leave may not span two leave years (`VALIDATION_ERROR` on `endDate`).
- `preview` throws only for an invalid span or an unknown / inactive type (validation errors); every policy problem is a warning.
- Test data: `createLeaveFixture()` in `adapter-mock/src/testing/leave-fixture.ts` (a separate file instead of a block in `fixture.ts`, to avoid merge conflicts), exported from `@hrms/adapter-mock/testing`. Opt-in: `createFixtureDataset(createLeaveFixture())`.
- Dates in the apply drawer are native `<input type="date">` fields (easy to type and test); sessions adapt to the type's `allowHalfDay` and single vs multi-day.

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

- [x] The full journey works across personas: Staff applies, Manager approves, Admin approves, and Staff sees the request as APPROVED with the balance deducted.

**Notes (deviations)**

- The journey is covered three times: a mock-service test on the fixture (`leave.mock.test.ts`), one on the real generated dataset (`leave.real-dataset.test.ts`), and a component test that clicks through `/approvals` as Sam, then Alex, then checks `/leave` as Jordan (`ApprovalsPage.test.tsx`).
- The queue holds requests whose current step the caller is the _intended_ approver of (assigned manager, or any admin for an ORG_ADMIN step). Admin overrides of a manager step are possible (`context().isOverride`, audited with `override: true`) but such requests stay in the manager's queue, not the admin's. `pendingCount` equals `pending({}).page.totalElements`.
- The domain check runs before the version check, so acting twice is `INVALID_STATE_TRANSITION` even with a fresh version.
- Notifications: apply → applicant (`LEAVE_SUBMITTED`) + next approver (`LEAVE_APPROVAL_REQUIRED`); step 1 → applicant (`LEAVE_STEP_APPROVED`) + admins except applicant and actor; final → applicant (`LEAVE_APPROVED`); reject → applicant with the comment; cancel → approvers involved, and the applicant when someone else cancelled. Every apply / decision / cancel / adjust and every type or policy change writes an audit entry.
- "Team overlap" = active leave of the applicant's peers (same manager) and the manager.
- The pending count is a badge on the Pending tab. No sidebar badge: `NavItem` has no badge slot and `shell/*` is outside this group.
- Decisions use `useApproveLeave` / `useRejectLeave` from the leave feature (approvals has no mutations of its own).

---

## B22 — Leave calendar · M

**Depends on:** B21

**Ports**

- `leave.calendar({ from, to, scope: 'self' | 'team' | 'org' })`

**UI**

- Month grid and list toggle. Holidays are overlaid.
- The scope selector is limited by permissions.

**Notes (deviations)**

- Done: month grid (Monday-first weeks, pending leave dashed, half days marked ½), list view, holidays overlaid, "Show pending" switch, scope selector (`self` always; `team` with `leave:read:team`; `org` with `leave:read:any`). The mock enforces the same scopes (`forbidden` otherwise). Month, view, scope and pending live in the URL (`?month=2026-12&view=list&scope=org&pending=false`).
- `team` scope = the caller plus their direct reports. The grid always starts on Monday (company `weekStartsOn` is not read yet).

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

**Tasks**

- [x] Mock `dashboards.staff()` (any employee), `manager()` (`employee:read:team`), `admin()` (`employee:read:any`); a missing permission is `forbidden`.
- [x] Hooks `useStaffDashboard`, `useManagerDashboard`, `useAdminDashboard` (each takes `{ enabled }`).
- [x] `/dashboard` renders the highest dashboard the session allows (admin → manager → staff); users with several get tabs, kept in `?view=`.
- [x] Charts: 30-day (admin) and 14-day (manager) attendance trends, leave by type, department headcount.

**Done when**

- [x] The numbers agree with the underlying pages. For example, pending approvals on the dashboard equals the length of the approvals queue. (`dashboards.mock.test.ts` compares each figure with the service behind its page: approvals queue, corrections review queue, org board counts, `departments.memberCount`, `attendance.monthSummary`, `leave.myBalances`, `audit.list`.)

**Notes (deviations)**

- **Model additions** (`domain/models/dashboard.ts`, dashboards only): `StaffDashboard.pendingRequestCount`; `ManagerKpis.pendingCorrections`; `ManagerDashboard.week`, `offThisWeek`, `attendanceTrend`; `AdminKpis.onNoticeEmployees`, `inactiveEmployees`, `joinersThisMonth`, `leaversThisMonth`, `pendingAdminApprovals`; `AdminDashboard.todayCounts`. Stage C must add them to the contract.
- **How the mock computes them:** attendance rows come from the shared read model (`attendance.support.ts`: `toTeamRow`, `countRows`), exactly like the team and organization boards. Everything else calls the raw, already-implemented mock services with the caller's permissions (approvals, corrections, leave calendar, my requests and balances, holidays, notifications, audit), so the dashboard can't drift from the pages. Nothing in other services was edited.
- **Definitions:**
  - Headcount = every employee row; active = `ACTIVE`; on notice = `ON_NOTICE`; inactive = `INACTIVE` + `TERMINATED`. Department headcount counts active and on-notice employees, like `departments.memberCount`.
  - Joiners and leavers = `dateOfJoining` / `dateOfExit` in the current calendar month (org zone).
  - KPI "present" equals the board's PRESENT chip (late people are included; half days are not). In the trend, half days count as present.
  - Trends cover the 30 (admin) or 14 (manager) calendar days **before today**, organization working days only (weekend settings and holidays skipped), so today's not-yet-marked people don't drag the line down.
  - "Pending approvals" (manager) = `approvals.pendingCount()`; on the admin dashboard it is the admin's own queue (requests at the admin step), with `pendingLeave` = every pending request as the hint.
  - "Who's off this week" = the leave calendar's `team` scope for Monday–Sunday, approved and pending.
  - Leave by type = approved days per type in the current leave year; utilization = used / (entitled + carried forward + adjusted) over the year's balances.
- **UI:** the staff view reuses `CheckInCard`, `MonthSummaryStats` and `LeaveBalanceCards` (they keep their own queries, so check-in and leave flows update them directly), plus the summary for requests and holidays. The holiday list, approval queue count and audit feed come from the dashboard summary rather than `useHolidayRange`, `usePendingApprovalCount` and `useAuditLogs`, so each dashboard is one request; the numbers are the same services. Latest notifications stay in the topbar bell.
- **Charts:** Recharts (added to `apps/web` from the catalog) inside `ChartCard`, colors from `--chart-1…3` in fixed order (present, on leave, absent). Each chart has an HTML legend, a hover tooltip, an `aria-label` summary and a "Show data table" disclosure. The palette check (dataviz validator) passes CVD separation in both themes; the dark-theme teal and amber sit above the validator's lightness band, which is a design-token matter (not changed here).
- **Tests:** `createDashboardsFixture()` (`adapter-mock/src/testing/dashboards-fixture.ts`) = attendance + leave fixtures with a joiner, a leaver on notice and an inactive employee. Mock tests (aggregates, per-role `forbidden`, the 48-employee dataset under 1.5 s), conformance probes in `conformance.dashboards.test.ts`, hook tests, and component tests for each dashboard variant.
- **Follow-ups:** employee mutations (`employees.*`) don't invalidate `dashboardKeys` yet (the headcount refreshes after the 30 s stale time); notification reads don't either.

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

**Tasks**

- [x] Mock `reports.run` for all six types, computed from the DB tables with the attendance read model (`attendance.support.ts` `dayView`, `monthSummary`) and the stored leave balances. Paged and sortable by any row key (`listItems`).
- [x] Mock `reports.summary` (new port method): chart totals over every matching row.
- [x] Mock `reports.exportCsv`: every filtered row in the default order, built with `shared-utils/toCsv` (UTF-8 BOM, CRLF, quoting, `escapeFormulas`). The filename is `<type>_<period>.csv`, e.g. `attendance_2026-12-01_2026-12-31.csv`, `attendance-monthly_2026-12.csv`, `leave-utilization_2026.csv`. Each export writes a `REPORT_EXPORTED` audit entry (filters, scope and row count).
- [x] Scope: `report:read:any` → organization, `report:read:team` → direct reports, otherwise `forbidden`. The departments report is organization-only (also guarded on `/reports/departments`).
- [x] app-core: `useReport`, `useReportSummary`, `useExportReport` (invalidates the audit feed).
- [x] `/reports`: catalogue cards filtered by permission. `/reports/[type]`: report picker, per-type filters in the URL (date range, month, leave year, department, employee, leave type, status…), a summary bar chart (Recharts in `ChartCard`, `--chart-1`), the DataTable preview and an "Export CSV" button with a pending state. Unknown types are a 404.

**Done when**

- [x] Each report's figures match a fixture with known values (`reports.mock.test.ts`, `createReportsFixture`).
- [x] Manager sees only direct reports; admin sees the organization; staff gets 403 / `forbidden` (mock, conformance and component tests).
- [x] The CSV has headers, escapes commas / quotes / line breaks, neutralizes formulas, and holds every filtered row, not just the visible page (mock and component tests).
- [x] Export downloads a file with a sensible name and is audited (component test mocks `URL.createObjectURL`).

**Notes (deviations)**

- `exportCsv` returns the platform-neutral `CsvExport` (`{ filename, mimeType, content }`) from the B06 port, not a `Blob`; the web app turns it into a download (`features/reports/lib/download.ts`).
- **New port method** `reports.summary(type, filters) → ReportSummary` (`GET /reports/{type}/summary`), so the chart covers the whole filtered result instead of one page. Stage C must add it to the OpenAPI contract and the REST adapter.
- **Domain:** appended `AuditAction.REPORT_EXPORTED` and `AuditEntityType.REPORT` (no export action existed). The audit UI labels them automatically; `notificationHref` got a `REPORT` case to stay exhaustive.
- `monthSummary` in `attendance.mock.ts` is now exported (no behaviour change) so monthly and department attendance rates use exactly the attendance page's numbers.
- Daily attendance rows stop at today (future days have no status). Availability includes future days (it is for planning). The department `attendanceRate` covers the reference date's month up to today.
- Managers' scope is their direct reports, as on the team attendance board; their own row is not included.
- The employee filter lists the first 100 visible employees (same limit as the employee form's manager picker). The leave year picker uses calendar years.
- `recharts` (already in the catalog) is now a dependency of `apps/web`.

---

## B25 — Notifications · M

**Depends on:** B21

**Ports**

- `notifications.list(cursor)`, `unreadCount()`, `markRead(id)`, `markAllRead()`

**Mock**

- Leave apply, approve and reject, and correction decisions **create notifications** for the right recipients.

**UI**

- Topbar bell with a badge (polls `unreadCount`), dropdown preview, `/notifications` page.

**Tasks**

- [x] Mock `notifications.*`: only the caller's own inbox, newest first, cursor-paged (`unreadOnly` filter). Another user's id → `not_found`.
- [x] Topbar bell (`NotificationBell`): unread badge polled every 30 s and paused while the tab is hidden; dropdown with the latest 5, "Mark all as read" and "View all".
- [x] `/notifications`: All / Unread switch (`?show=unread`), mark one read, mark all read, "Load more". Opening an item marks it read and navigates to its link.

**Done when**

- [x] Each persona sees only their own notifications, and the read flows update the badge (mock, hook and component tests).
- [ ] Leave and correction decisions create notifications: these are written by groups C and D through `ctx.notify`. The read side is checked with direct `ctx.notify` calls.

**Notes (deviations)**

- Marking read is bookkeeping, so it writes no audit entry (there is no audit action for it).
- A `link` (entity type + id) becomes a page in `notificationHref`. Approval-needed types go to `/approvals`; leave goes to `/leave` (cancellations to `/leave/calendar`); corrections to `/attendance/corrections`; employees to `/employees/:id` (profile types to `/profile`); and so on. Pages don't deep-link to the single request yet.
- app-core gained `useAppCursorQuery` (an infinite query over `CursorPage`), `useNotificationFeed`, `useUnreadNotificationCount` (`NOTIFICATION_POLL_INTERVAL_MS`), `useMarkNotificationRead` and `useMarkAllNotificationsRead`.

---

## B26 — Audit logs · M

**Depends on:** B14, B21

**Mock**

- Every mutating mock service writes an audit entry: actor, action, entity, before/after, correlationId, and `channel: 'WEB'`.

**Ports**

- `audit.list({ entityType, entityId, actorId, from, to, cursor })`

**UI**

- `/audit-logs`: Admin only. Filters plus a JSON diff viewer.

**Tasks**

- [x] Mock `audit.list`, `get` and `listActors` need `audit:read`, so Staff and Manager get `forbidden`. Filters: entity type, entity id, actor, action, and `from` / `to` dates in the organization zone (bad or inverted dates → `validation`). Results are newest first and cursor-paged. Actor names are resolved from the current people data.
- [x] `/audit-logs`: URL-synced filters (record type, record ID, actor combobox, action, date range), a table with "Load more", and a detail Sheet. The Sheet shows who, when, channel, IP and correlation id, plus a `JsonDiff` of before and after with a "Show history" link for the record.
- [x] `JsonDiff` (no new deps): a recursive structural diff. Added, removed and changed keys get token colors, `+/−/~` markers and screen-reader labels; changed values are shown as `<del>` → `<ins>`.

**Done when**

- [x] Admin sees the trail (seeded history plus live entries); Staff and Manager get the 403 route guard and a mock `forbidden`.
- [ ] Every mutating service writes audit entries: groups A–D own this in their services. `system.resetDemoData` and `auth.*` entries already show.

**Notes (deviations)**

- **New port method** `audit.listActors(): Promise<ActorRef[]>` (`GET /audit-logs/actors`) feeds the actor filter without depending on the employees service.
- Audit rows store field-level `changes`, not whole snapshots. The diff viewer rebuilds before and after from them: `null` on one side means the field was added or removed.
- Cursors are opaque offsets (`cursorPaginate`), so entries written while paging can shift a page. This is fine for demo mode.
- The selected entry lives in component state, not the URL.

---

## B27 — Settings · M

**Depends on:** B20

**Ports**

- `settings.getCompany`, `updateCompany` (name, timezone, leave year start, weekend days)
- `leaveTypes.*`, `leavePolicies.*`

**UI**

- `/settings/*` tabs. Admin only.

**Tasks**

- [x] Settings mock: `getCompany` and `getApprovalPolicy` for every signed-in user; `updateCompany` needs `settings:manage`, checks the singleton's `version` (`VERSION_CONFLICT`), validates every field (same rules as `companySettingsSchema`), derives `workweek`, mirrors name / zone / country / leave-year start onto `organization` and writes a `SETTINGS_UPDATED` audit row.
- [x] Hooks: `useCompanySettings`, `useApprovalPolicy`, `useUpdateCompanySettings` (invalidates settings, leave, attendance, dashboards, employees, me and audit).
- [x] `/settings` layout with section tabs (Company, Leave types, Leave policies, and Work schedules → the existing B17 page), filtered by permission. `/settings` redirects to `/settings/company`.
- [x] `/settings/company`: name, time zone (searchable IANA list), country, leave-year start month, weekend days and week start. A conflict banner with "Reload latest" like the employee edit page, and the read-only approval chain.
- [x] `/settings/leave-types`: list + FormDrawer create / edit; activate / deactivate through a ConfirmDialog.
- [x] `/settings/leave-policies`: list (In force / Upcoming / Superseded per type) + FormDrawer create / edit; warns about active types without a policy.
- [x] Tests: mock rules, personas, version conflict and validation (`settings.mock.test.ts`, `conformance.settings.test.ts`); app-core hooks (`app-core/src/features/settings/settings.test.tsx`); component tests for each tab and the section nav (`apps/web/src/features/settings/settings.test.tsx`).

**Done when**

- [x] Changing the weekend days changes leave day counts and the attendance evaluation. _(`settings.mock.test.ts`: a Friday weekend drops the Mon–Fri leave preview from 5 to 4 days, turns a past ABSENT Friday into WEEKLY_OFF with one working day fewer in the month summary, and removes approved leave on that Friday from the attendance view. A Monday weekend makes a 10:00 check-in not late. The app-core test shows an open leave preview refetching after the settings mutation.)_

**Notes (deviations)**

- No mock cache needed invalidating: leave and attendance read `settings.weekendDays` from the DB on every call, and the one memoized index in `attendance.support.ts` (approved leave per day) is already keyed on the weekend days.
- Stored attendance records keep their evaluated status. A weekend change affects days without a record, new check-ins and open days, not past records (no recalculation job in v1). Approved leave keeps its deducted days.
- An empty weekend is allowed (seven working days); seven weekend days are refused.
- `/settings` itself has no route rule of its own: it redirects to `/settings/company` (`settings:manage`). Each tab keeps its nav permission (`settings:manage`, `leave:policy:manage`, `schedule:manage`), all admin-only; a test asserts `requiredPermissionForPath` for each.
- Leave types and policies are small unpaged lists (the ports return arrays), so they use a plain table rather than `DataTable` + URL state.
- The time-zone picker uses `Intl.supportedValuesOf('timeZone')` (with a short fallback list); shared-utils has no zone list.

**Integration follow-ups done in this batch**

- B17 open check: ticked in B17 (holiday → leave preview test).
- Attendance board: the department filter lists every department from `useAllDepartments` (inactive ones are marked), replacing `TODO(B15)`.
- Employee profile:
  - The Attendance tab embeds `MonthSummaryStats` and a read-only `AttendanceCalendar` with month navigation.
  - The Leave tab embeds `LeaveBalanceCards` (which now takes an optional `employeeId`) and a requests table.
  - The Job tab has a Work schedule card with the assignment history and, for `schedule:manage`, an "Assign schedule" drawer.
  - Visibility mirrors the mock: self, the manager of a direct report (read-only) or `…:read:any`; anyone else sees a "private" empty state.
- Leave calendar: weeks start on the company `weekStartsOn`, and weekend shading follows `weekendDays` (`monthGrid(month, weekStartsOn)`, `weekdayHeaders`). The attendance month calendar still starts on Monday. Leave day counting stays on the org weekend + every holiday (no per-employee schedules), as in B20.
- Lookups: `employees.lookups` and `departments.headCandidates` stay. Department and designation mutations already invalidate `employeeKeys.all`, the prefix of `employeeKeys.lookups`, so no extra key was needed. `app-core/src/features/settings/settings.test.tsx` proves a new department and designation show up in `useEmployeeLookups`.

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
