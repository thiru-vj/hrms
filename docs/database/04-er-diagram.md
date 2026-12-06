# 04 — Database Design and ER Diagram

## 1. Conventions

| Topic        | Convention                                                                                                                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Engine       | PostgreSQL 17. Extensions: `btree_gist` (exclusion constraints), `citext` (case-insensitive emails), `pgcrypto`.                                                                                                         |
| Primary keys | `uuid`, **UUIDv7** generated in the application. They are time-ordered, so B-tree indexes stay compact, and they are safe to expose.                                                                                     |
| Tenancy      | Every tenant-owned table has `organization_id uuid not null`. Uniques and FKs include it: `unique (organization_id, id)` is the FK target, so **a row can never reference a row of another tenant**, even through a bug. |
| Timestamps   | `timestamptz` (UTC). Business dates use `date`. Every table has `created_at`, `updated_at`, `created_by`, `updated_by`.                                                                                                  |
| Concurrency  | `version bigint` on mutable aggregates (JPA `@Version`).                                                                                                                                                                 |
| Soft delete  | Not generic. Entities that need it carry a `status` (`ACTIVE`/`INACTIVE`). HR records are deactivated, never hard-deleted.                                                                                               |
| Enums        | `varchar` + `CHECK` constraint, mapped as Java enums (`@Enumerated(STRING)`). Easier to evolve than PG enums.                                                                                                            |
| Migrations   | Flyway, one stream: `V{yyyyMMddHHmm}__{module}_{description}.sql`. Migrations are forward-only, and every one is reviewed.                                                                                               |
| Security     | The app connects as `hrms_app` (no DDL, no `BYPASSRLS`). Flyway runs as `hrms_owner`. RLS policies use `current_setting('app.org_id')`.                                                                                  |

## 2. ER diagram

```mermaid
erDiagram
    organizations ||--|| organization_settings : has
    organizations ||--o{ holidays : defines
    organizations ||--o{ work_schedules : defines
    organizations ||--o{ departments : has
    organizations ||--o{ designations : has
    organizations ||--o{ employees : employs
    organizations ||--o{ user_accounts : has

    user_accounts ||--o{ user_roles : granted
    user_accounts ||--o{ refresh_tokens : sessions
    user_accounts ||--o{ password_reset_tokens : resets
    user_accounts |o--|| employees : "logs in as"

    departments ||--o{ departments : "parent of"
    departments ||--o{ employees : contains
    employees |o--o{ departments : heads
    designations ||--o{ designations : "parent of"
    designations ||--o{ employees : "assigned to"
    employees |o--o{ employees : "reports to"

    work_schedules ||--o{ employee_schedule_assignments : "applies via"
    employees ||--o{ employee_schedule_assignments : follows
    employees ||--o{ attendance_records : records
    attendance_records |o--o{ attendance_correction_requests : corrected_by
    employees ||--o{ attendance_correction_requests : requests

    leave_types ||--o{ leave_policies : "governed by"
    employees ||--o{ leave_balances : holds
    leave_types ||--o{ leave_balances : "per type"
    leave_balances ||--o{ leave_balance_transactions : ledger
    employees ||--o{ leave_requests : applies
    leave_types ||--o{ leave_requests : "of type"
    leave_requests ||--o{ leave_approval_steps : "approved through"
    leave_requests |o--o{ leave_balance_transactions : causes
    approval_policies ||--o{ leave_requests : "snapshot of"

    user_accounts ||--o{ notifications : receives
    notifications ||--o{ notification_deliveries : "delivered via"
    organizations ||--o{ audit_logs : records

    organizations {
        uuid id PK
        varchar name
        varchar slug UK
        varchar timezone "IANA, e.g. Asia/Kolkata"
        varchar country_code
        smallint leave_year_start_month
        varchar status "ACTIVE|SUSPENDED"
    }
    organization_settings {
        uuid organization_id PK,FK
        jsonb settings "validated by app schema"
        bigint version
    }
    user_accounts {
        uuid id PK
        uuid organization_id FK
        uuid employee_id FK "nullable for service users"
        citext email "UK per org"
        varchar password_hash "Argon2id"
        varchar status "PENDING_ACTIVATION|ACTIVE|LOCKED|DISABLED"
        int failed_login_count
        timestamptz locked_until
        uuid security_stamp "rotated on password change / disable"
        timestamptz last_login_at
        bigint version
    }
    user_roles {
        uuid user_id PK,FK
        varchar role PK "ADMIN|MANAGER|STAFF"
        uuid organization_id FK
    }
    refresh_tokens {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        uuid family_id "one family = one session"
        bytea token_hash UK "SHA-256"
        timestamptz expires_at
        timestamptz revoked_at
        uuid replaced_by_id
        varchar client_type "WEB|MOBILE|MCP"
        inet created_ip
        varchar user_agent
        timestamptz last_used_at
    }
    password_reset_tokens {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK
        timestamptz expires_at
        timestamptz used_at
    }
    departments {
        uuid id PK
        uuid organization_id FK
        varchar code "UK per org"
        varchar name
        uuid parent_department_id FK
        uuid head_employee_id FK
        varchar status
        bigint version
    }
    designations {
        uuid id PK
        uuid organization_id FK
        varchar code "UK per org"
        varchar title
        int level
        uuid parent_designation_id FK
        varchar status
    }
    employees {
        uuid id PK
        uuid organization_id FK
        varchar employee_code "UK per org, EMP-00042"
        varchar first_name
        varchar last_name
        citext work_email "UK per org"
        varchar phone
        date date_of_birth
        varchar gender
        jsonb address
        uuid department_id FK
        uuid designation_id FK
        uuid reporting_manager_id FK
        varchar employment_type "FULL_TIME|PART_TIME|CONTRACT|INTERN"
        varchar employment_status "ACTIVE|ON_NOTICE|INACTIVE|TERMINATED"
        date date_of_joining
        date date_of_exit
        varchar timezone "nullable → org timezone"
        bigint version
    }
    holidays {
        uuid id PK
        uuid organization_id FK
        date holiday_date
        varchar name
        varchar type "PUBLIC|OPTIONAL"
    }
    work_schedules {
        uuid id PK
        uuid organization_id FK
        varchar name
        time start_time
        time end_time
        smallint grace_minutes
        smallint working_days_mask "bit 0=Mon … 6=Sun"
        boolean is_default
    }
    employee_schedule_assignments {
        uuid id PK
        uuid organization_id FK
        uuid employee_id FK
        uuid work_schedule_id FK
        date effective_from
        date effective_to "null = open; EXCLUDE overlap"
    }
    attendance_records {
        uuid id PK
        uuid organization_id FK
        uuid employee_id FK
        date work_date "UK (employee_id, work_date)"
        timestamptz check_in_at
        timestamptz check_out_at
        varchar zone_id "zone used to derive work_date"
        jsonb schedule_snapshot
        int worked_minutes
        int late_minutes
        int early_departure_minutes
        boolean missing_checkout
        varchar status "PRESENT|HALF_DAY|ABSENT|ON_LEAVE|HOLIDAY|WEEKLY_OFF"
        varchar source "WEB|MOBILE|CORRECTION|SYSTEM"
        bigint version
    }
    attendance_correction_requests {
        uuid id PK
        uuid organization_id FK
        uuid employee_id FK
        uuid attendance_record_id FK
        date work_date
        timestamptz requested_check_in
        timestamptz requested_check_out
        text reason
        varchar status "PENDING|APPROVED|REJECTED|CANCELLED"
        uuid reviewer_id FK
        timestamptz reviewed_at
        text review_comment
        bigint version
    }
    leave_types {
        uuid id PK
        uuid organization_id FK
        varchar code "CASUAL|SICK|EARNED|UNPAID|custom"
        varchar name
        boolean is_paid
        boolean requires_balance
        boolean allow_half_day
        varchar status
    }
    leave_policies {
        uuid id PK
        uuid organization_id FK
        uuid leave_type_id FK
        numeric annual_entitlement "5,1"
        varchar accrual_method "ANNUAL_UPFRONT|MONTHLY"
        numeric carry_forward_max
        smallint max_consecutive_days
        smallint min_notice_days
        boolean allow_negative_balance
        boolean count_holidays_and_weekends
        date effective_from
    }
    leave_balances {
        uuid id PK
        uuid organization_id FK
        uuid employee_id FK
        uuid leave_type_id FK
        int leave_year "UK (employee, type, year)"
        numeric entitled
        numeric carried_forward
        numeric adjusted
        numeric used
        numeric pending
        bigint version
    }
    leave_balance_transactions {
        uuid id PK
        uuid organization_id FK
        uuid leave_balance_id FK
        uuid leave_request_id FK "UK (leave_request_id, type)"
        varchar type "GRANT|RESERVE|RELEASE|DEDUCT|RESTORE|ADJUST|CARRY_FORWARD"
        numeric amount
        uuid actor_id
        timestamptz created_at
    }
    leave_requests {
        uuid id PK
        uuid organization_id FK
        uuid employee_id FK
        uuid leave_type_id FK
        date start_date
        date end_date
        varchar start_session "FULL|FIRST_HALF|SECOND_HALF"
        varchar end_session
        numeric total_days
        int4range slot_range "generated; EXCLUDE overlap while active"
        text reason
        varchar status "PENDING|APPROVED|REJECTED|CANCELLED"
        smallint current_step
        jsonb approval_policy_snapshot
        timestamptz submitted_at
        timestamptz decided_at
        timestamptz cancelled_at
        bigint version
    }
    leave_approval_steps {
        uuid id PK
        uuid organization_id FK
        uuid leave_request_id FK "UK (request, step_order)"
        smallint step_order
        varchar approver_type "REPORTING_MANAGER|ORG_ADMIN"
        uuid assigned_approver_id "null = any admin"
        varchar status "WAITING|PENDING|APPROVED|REJECTED|SKIPPED|CANCELLED"
        uuid acted_by
        timestamptz acted_at
        text comment
    }
    approval_policies {
        uuid id PK
        uuid organization_id FK
        varchar subject "LEAVE"
        jsonb steps "default: [REPORTING_MANAGER, ORG_ADMIN]"
        boolean is_default
    }
    notifications {
        uuid id PK
        uuid organization_id FK
        uuid recipient_user_id FK
        varchar type
        varchar title
        text body
        jsonb payload "deep-link ids only"
        timestamptz read_at
        timestamptz created_at
    }
    notification_deliveries {
        uuid id PK
        uuid notification_id FK
        varchar channel "EMAIL"
        varchar status "PENDING|SENT|FAILED|DEAD"
        smallint attempts
        text last_error
        timestamptz sent_at
    }
    audit_logs {
        uuid id PK
        uuid organization_id FK
        timestamptz occurred_at
        uuid actor_id
        varchar actor_type "USER|SYSTEM"
        varchar channel "WEB|MOBILE|API|MCP|SYSTEM"
        varchar client_id
        varchar action "e.g. LEAVE_APPROVED"
        varchar entity_type
        uuid entity_id
        jsonb changes "before/after, sensitive fields masked"
        varchar correlation_id
        inet ip_address
        varchar user_agent
    }
```

Supporting tables that are not drawn: `employee_sequences (organization_id PK, next_value)`, `notification_preferences`, `processed_events (consumer, event_id) PK`, Spring Modulith `event_publication`.

## 3. Integrity rules enforced in the database (not only in code)

| Rule                                            | Mechanism                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No duplicate check-in per day                   | `unique (organization_id, employee_id, work_date)` on `attendance_records`                                                                                                                                                                                                                                                                                            |
| No overlapping active leave, half-days included | `slot_range` = `int4range(epochDay(start)*2 + (start_session = SECOND_HALF ? 1 : 0), epochDay(end)*2 + (end_session = FIRST_HALF ? 1 : 2))`. `EXCLUDE USING gist (organization_id WITH =, employee_id WITH =, slot_range WITH &&) WHERE (status IN ('PENDING','APPROVED'))`. A morning half-day and an afternoon half-day on the same date therefore do not conflict. |
| No duplicate balance deduction                  | `unique (leave_request_id, type)` on `leave_balance_transactions`. A retried or concurrent approval cannot insert a second `DEDUCT`.                                                                                                                                                                                                                                  |
| Balance consistency                             | `CHECK (used >= 0 AND pending >= 0)`. The ledger can be re-summed to verify `used` / `pending` (nightly reconciliation job).                                                                                                                                                                                                                                          |
| No overlapping schedule assignments             | `EXCLUDE USING gist (employee_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&)`                                                                                                                                                                                                                                                                      |
| Cross-tenant references impossible              | Composite FKs `(organization_id, x_id) → x(organization_id, id)`                                                                                                                                                                                                                                                                                                      |
| Audit log append-only                           | `REVOKE UPDATE, DELETE ON audit_logs FROM hrms_app`. Monthly range partitions (Phase 7).                                                                                                                                                                                                                                                                              |
| Tenant isolation (defense in depth)             | RLS policy `USING (organization_id = current_setting('app.org_id')::uuid)` on every tenant table                                                                                                                                                                                                                                                                      |

## 4. Leave balance model

```
available = entitled + carried_forward + adjusted − used − pending
```

| Event                                                                    | Ledger entries                        | Balance effect                                                                                  |
| ------------------------------------------------------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Apply (PENDING)                                                          | `RESERVE +d`                          | `pending += d` (rejected with 422 if `available < d` and the policy disallows negative balance) |
| Intermediate step approved                                               | none                                  | none                                                                                            |
| Final approval                                                           | `RELEASE −d`, `DEDUCT +d`             | `pending −= d`, `used += d`                                                                     |
| Rejected / cancelled while pending                                       | `RELEASE −d`                          | `pending −= d`                                                                                  |
| Cancelled after approval (allowed before start date; admin may override) | `RESTORE −d`                          | `used −= d`                                                                                     |
| Unpaid leave (`requires_balance = false`)                                | `DEDUCT` only, recorded for reporting | `used += d`, never blocks                                                                       |

Reserving at submission stops an employee from overbooking with several pending requests. The **deduction** still happens only at the final approval stage, as the requirement asks. All transitions run in one transaction that locks the balance row (`SELECT … FOR UPDATE`) and checks the request `version`.
