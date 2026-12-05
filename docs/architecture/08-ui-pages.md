# 08 — UI Page Breakdown

## 1. Shell

- **Public layout** `(auth)`: a centered card on the `background` color with the brand mark and a theme toggle.
- **App layout** `(app)`: a collapsible sidebar (role-filtered nav), a top bar (global search, notifications bell with unread badge, theme switcher, user menu), breadcrumb and a content area of at most 1440 px. Below `lg` the sidebar becomes a sheet.
- **Shared page primitives** in `shared/`:
  - `PageHeader` (title, description, actions)
  - `DataTable` (TanStack Table with server pagination, sort and filters synced to the URL)
  - `StatCard`, `ChartCard`, `EmptyState`
  - `ErrorState` (shows the `correlationId`), `ConfirmDialog`, `FormDrawer`
  - Skeleton loaders

## 2. Pages

| Route                                    | Page                                                                            |   ADMIN    |   MANAGER    |   STAFF    | Key components                         |
| ---------------------------------------- | ------------------------------------------------------------------------------- | :--------: | :----------: | :--------: | -------------------------------------- |
| `/login`                                 | Sign in (workspace, email, password)                                            |     ✓      |      ✓       |     ✓      | LoginForm, rate-limit / lock messaging |
| `/forgot-password`, `/reset-password`    | Password reset                                                                  |     ✓      |      ✓       |     ✓      |                                        |
| `/dashboard`                             | Role-specific dashboard                                                         | Admin view | Manager view | Staff view | See §3                                 |
| `/profile`                               | My profile + editable permitted fields, security (change password, sessions)    |     ✓      |      ✓       |     ✓      | ProfileCard, SessionsTable             |
| `/attendance`                            | My attendance: today's card (check-in/out), month calendar, history table       |     ✓      |      ✓       |     ✓      | CheckInCard, AttendanceCalendar        |
| `/attendance/corrections`                | My correction requests / team requests to review                                |     ✓      |      ✓       |     ✓      |                                        |
| `/attendance/team`                       | Team attendance by date                                                         |     ✓      |      ✓       |            | TeamAttendanceTable                    |
| `/attendance/organization`               | Organization overview + filters                                                 |     ✓      |              |            |                                        |
| `/leave`                                 | My balances, apply leave (drawer with live preview), my requests                |     ✓      |      ✓       |     ✓      | LeaveBalanceCards, LeaveApplyForm      |
| `/leave/calendar`                        | Leave calendar (self / team / org by permission)                                |     ✓      |      ✓       |     ✓      |                                        |
| `/approvals`                             | Pending leave approvals queue + history                                         |     ✓      |      ✓       |            | ApprovalQueue, ApprovalTimeline        |
| `/employees`                             | Directory: search, filter, sort, paginate                                       |  ✓ (all)   |   ✓ (team)   |            | EmployeesTable                         |
| `/employees/new`, `/employees/[id]/edit` | Employee form (personal, employment, access)                                    |     ✓      |              |            | Multi-section form                     |
| `/employees/[id]`                        | Profile tabs: overview, attendance, leave, team                                 |     ✓      |   ✓ (team)   |            |                                        |
| `/departments`, `/departments/[id]`      | CRUD, head assignment, members                                                  |     ✓      |     read     |    read    |                                        |
| `/designations`                          | CRUD, hierarchy tree                                                            |     ✓      |     read     |    read    |                                        |
| `/holidays`                              | Holiday calendar (CRUD for admin)                                               |     ✓      |      ✓       |     ✓      |                                        |
| `/reports`                               | Report catalogue → filters → table preview → CSV export                         |     ✓      |   ✓ (team)   |            | ReportBuilder                          |
| `/notifications`                         | All notifications, mark read                                                    |     ✓      |      ✓       |     ✓      |                                        |
| `/audit-logs`                            | Filterable audit trail with diff viewer                                         |     ✓      |              |            | AuditDiff                              |
| `/settings/*`                            | Company, work schedules, leave types & policies, approval policy (read-only v1) |     ✓      |              |            |                                        |
| `/403`, `/404`, `error.tsx`              | Error states                                                                    |            |              |            |                                        |

## 3. Dashboards

| Admin                                                                          | Manager                                                  | Staff                                                             |
| ------------------------------------------------------------------------------ | -------------------------------------------------------- | ----------------------------------------------------------------- |
| KPI tiles: total employees, active, present today, absent today, pending leave | KPI tiles: team size, present, absent, pending approvals | Profile summary card                                              |
| Attendance trend (30-day line, present vs. absent)                             | Team attendance today (stacked bar by status)            | Today's attendance + check-in/out button                          |
| Department headcount (bar)                                                     | Upcoming team leaves (list, 14 days)                     | Month attendance summary (donut: present / late / absent / leave) |
| Leave by type (donut) + utilization (bar)                                      | Approval queue preview                                   | Leave balances (progress bars)                                    |
| Absentees today (table)                                                        |                                                          | Recent leave requests with status                                 |
| Recent activity (from the audit feed)                                          |                                                          | Upcoming holidays, latest notifications                           |

Charts use Recharts inside `ChartCard`. Series colors come from tokens (`--chart-1…5`), so charts follow light and dark themes.

## 4. UX standards

- Every list page has URL-synced filters, empty, loading and error states, and keyboard-navigable tables.
- Forms use React Hook Form with Zod resolvers. Server `fieldErrors` are mapped onto fields, and submit buttons disable while pending.
- Destructive or state-changing actions (deactivate, reject, cancel) use `ConfirmDialog`. Reject requires a comment.
- Dates are shown in the user's zone with `shared-utils` formatters. Never use raw `toLocaleString` in components.
- The UI meets WCAG 2.2 AA: focus rings use `--ring`, and color is never the only status signal (badges include text and an icon).
