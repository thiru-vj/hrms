# 03 — Backend Module Boundaries

## 1. Modular monolith with Spring Modulith

Each business capability is a top-level package under `com.hrms.platform`. **Spring Modulith** checks the boundaries in a unit test (`ApplicationModules.of(HrmsApplication.class).verify()`):

- Only the module's **base package** (plus explicitly declared `@NamedInterface` packages) is public to other modules.
- Sub-packages (`domain`, `application`, `infrastructure`, `web`) are internal.
- Dependency cycles between modules fail the build.

### Package template

```
com.hrms.platform.leave/
├─ LeaveFacade.java              public API used by other modules (queries / commands)
├─ LeaveRequestApproved.java     public domain events (records)
├─ LeaveRequestSubmitted.java …
├─ domain/                       LeaveRequest, LeaveBalance, LeaveDayCalculator, state machine
├─ application/                  LeaveApplicationService, LeaveApprovalService, LeaveAccessPolicy
├─ infrastructure/               JPA entities/repositories, mappers, schedulers
└─ web/                          controllers implementing generated OpenAPI interfaces, MapStruct mappers
```

### Shared kernel (`com.hrms.platform.shared`)

This is an open module that holds only technical primitives with no business rules:

- `tenancy`: `TenantContext`, Hibernate `CurrentTenantIdentifierResolver`, RLS session setter
- `security`: `ActorContext` (`actorId`, `employeeId`, `orgId`, `roles`, `permissions`, `channel`, `clientId`), `Permission` enum
- `error`: `DomainException` hierarchy → RFC 9457 Problem Details
- `persistence`: `BaseTenantEntity` (`id` UUIDv7, `organizationId` `@TenantId`, audit timestamps, `version`)
- `web`: pagination types, correlation-id filter, idempotency filter
- `time`: `Clock` bean, zone helpers

## 2. Modules and responsibilities

| Module           | Owns (tables)                                                                                                                    | Responsibilities                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **organization** | organizations, organization_settings, holidays, work_schedules, employee_schedule_assignments                                    | Tenant registry, company settings, holiday calendar, working schedules and shifts, `WorkCalendar` (is this date a working day for employee X?) |
| **auth**         | user_accounts, user_roles, refresh_tokens, password_reset_tokens                                                                 | Login, tokens, rotation, sessions, password lifecycle, account status, role assignment                                                         |
| **department**   | departments                                                                                                                      | Department CRUD, hierarchy, deactivation, head assignment (head validated through the `DepartmentHeadValidator` port, see §3)                  |
| **designation**  | designations                                                                                                                     | Designation CRUD and hierarchy (`level`, `parent`)                                                                                             |
| **employee**     | employees, employee_sequences                                                                                                    | Employee lifecycle, profile, reporting line, search, activation and deactivation, `TeamDirectory` (direct reports)                             |
| **attendance**   | attendance_records, attendance_correction_requests                                                                               | Check-in/out, daily status, late/early/missing-checkout evaluation, corrections, team and org views                                            |
| **leave**        | leave_types, leave_policies, leave_balances, leave_balance_transactions, leave_requests, leave_approval_steps, approval_policies | Policies, entitlements, balances, application, approval workflow, cancellation, leave calendar                                                 |
| **notification** | notifications, notification_deliveries, notification_preferences, processed_events                                               | In-app notifications, email delivery, RabbitMQ consumers, retry and DLQ handling                                                               |
| **reporting**    | (read-only SQL views)                                                                                                            | Dashboards, analytics, CSV exports                                                                                                             |
| **audit**        | audit_logs                                                                                                                       | Append-only audit trail; `AuditRecorder` API                                                                                                   |

## 3. Allowed module dependencies

```mermaid
flowchart TD
    shared((shared kernel))
    org[organization]
    auth[auth]
    dept[department]
    desig[designation]
    emp[employee]
    att[attendance]
    leave[leave]
    notif[notification]
    rep[reporting]
    audit[audit]

    auth --> org
    dept --> org
    desig --> org
    emp --> org
    emp --> dept
    emp --> desig
    emp --> auth
    att --> emp
    att --> org
    leave --> emp
    leave --> org
    rep --> emp
    rep --> att
    rep --> leave
    rep --> dept
    auth --> audit
    emp --> audit
    att --> audit
    leave --> audit
    dept --> audit
    org --> audit

    leave -. events .-> notif
    att -. events .-> notif
    emp -. events .-> notif
    emp -. events .-> auth
```

Solid arrows are compile-time calls to a public facade. Dotted arrows are domain events: the publisher does not know who subscribes.

Notes on tricky edges:

- **Department head ↔ Employee cycle.** Employee references department, and department head references employee. To break the cycle, `department` declares an SPI `DepartmentHeadValidator`, which `employee` implements (dependency inversion). `department` never imports `employee`.
- **Employee deactivation → account disable.** `employee` publishes `EmployeeDeactivated`, and `auth` listens to it and disables the user account and revokes its sessions. `employee` calls `AuthFacade.createAccount(...)` only when an admin creates an employee with login access.
- **Audit is called in the same transaction.** Modules call `AuditRecorder.record(...)` inside their own transaction, so an audit row exists if and only if the change committed. Audit depends on nothing except `shared`.
- **Notifications go through the outbox.** Events are persisted to Spring Modulith's `event_publication` table in the same transaction and then externalized to RabbitMQ (`hrms.events` topic exchange). Notification consumers are idempotent (`processed_events`).
- **Reporting is read-only.** It uses `JdbcClient` against reporting views defined in migrations (CQRS-lite) and still applies tenant and scope filters. It never writes.

## 4. Key domain events (public, versioned records)

| Event                                                                                                                        | Publisher    | Consumers            |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------- |
| `EmployeeCreated`, `EmployeeUpdated`, `EmployeeDeactivated`, `ReportingManagerChanged`                                       | employee     | auth, notification   |
| `CheckedIn`, `CheckedOut`, `MissingCheckoutDetected`, `AttendanceCorrectionRequested`, `AttendanceCorrectionDecided`         | attendance   | notification         |
| `LeaveRequestSubmitted`, `LeaveRequestStepApproved`, `LeaveRequestApproved`, `LeaveRequestRejected`, `LeaveRequestCancelled` | leave        | notification         |
| `HolidayPublished`                                                                                                           | organization | notification         |
| `PasswordResetRequested`                                                                                                     | auth         | notification (email) |

Every event carries `eventId`, `occurredAt`, `organizationId`, `actorId` and `correlationId`. Payloads hold IDs and the minimum display data. They never contain secrets or tokens in clear text. The one exception, `PasswordResetRequested`, carries the reset token encrypted (AES-GCM, key from secret config) so the email consumer can build the link. It is excluded from logs and dead-letter dumps (doc 06 §5).
