# 05 — API Contract Strategy

## 1. Contract-first OpenAPI

The single source of truth is `packages/api-contracts/openapi/hrms.v1.yaml` (OpenAPI 3.1, split into `paths/*.yaml` and `schemas/*.yaml`).

```mermaid
flowchart LR
    SPEC[hrms.v1.yaml] -->|openapi-generator-maven-plugin<br/>interfaceOnly + DTOs| JAVA[Java API interfaces + DTOs<br/>target/generated-sources]
    SPEC -->|openapi-typescript| TS[schema.d.ts<br/>packages/api-contracts]
    TS --> CLIENT[@hrms/adapter-rest<br/>openapi-fetch typed client + mappers]
    SPEC -->|future| MCPT[MCP tool schemas]
    SPEC -->|Redocly lint + oasdiff| CI[CI gates]
    JAVA --> CTRL[Controllers implement interfaces]
```

Why contract-first and not code-first (springdoc annotations):

- The frontend must survive a backend rewrite (for example to NestJS). With contract-first, the spec belongs to neither backend and both must conform to it.
- Breaking changes surface as a diff to the spec (`oasdiff breaking` in CI), not as a surprise in the UI.
- The Java build still compiles without Node: the Maven plugin reads the YAML directly.
- springdoc is still used to **serve** Swagger UI from the bundled spec, and a test asserts that every operation in the spec has an implementing controller.

## 2. Conventions

| Topic                  | Convention                                                                                                                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base path / versioning | `/api/v1/...`. Breaking changes need a new major (`/api/v2`) and must run in parallel during deprecation. Additive changes are allowed within v1. Responses carry `Deprecation` / `Sunset` headers when relevant. |
| Resources              | Plural nouns (`/employees`, `/leave-requests`). State transitions are sub-resource actions: `POST /leave-requests/{id}/approve`.                                                                                  |
| "Me" endpoints         | `/me`, `/me/attendance`, `/me/leave-balances`, `/me/leave-requests`. The caller identity comes from the token and is never passed as a parameter.                                                                 |
| IDs                    | UUID strings. The human-facing `employeeCode` is a separate field.                                                                                                                                                |
| Time                   | Instants are ISO-8601 UTC (`2026-12-05T09:03:00Z`). Business dates use `YYYY-MM-DD`. The response includes the zone used where it matters (`zoneId`).                                                             |
| Pagination (offset)    | `?page=0&size=20&sort=lastName,asc` → `{ "items": [...], "page": { "number", "size", "totalElements", "totalPages" } }`. `size` is at most 100.                                                                   |
| Pagination (cursor)    | Large append-only lists (audit, notifications) use `?cursor=…&limit=50` → `{ "items": [...], "nextCursor": "…" }`.                                                                                                |
| Filtering              | Explicit, typed query params (`status`, `departmentId`, `from`, `to`, `q`). No generic query language.                                                                                                            |
| Concurrency            | Mutable resources expose `version`. `PUT`/`PATCH` must send it back, and a stale version returns `409` with `code: VERSION_CONFLICT`.                                                                             |
| Idempotency            | `Idempotency-Key` header (UUID) on `POST /attendance/check-in`, `/check-out`, `/leave-requests`, and `/approve` and `/reject`. A replay returns the original response.                                            |
| Errors                 | RFC 9457 `application/problem+json` (see below).                                                                                                                                                                  |
| Success envelope       | None for single resources; the body is the resource. Collections use the page shape above.                                                                                                                        |
| Exports                | `GET /reports/{type}.csv?...` streams `text/csv` with `Content-Disposition`. Excel comes later as `.xlsx` at the same path.                                                                                       |

### Error shape

```json
{
  "type": "https://hrms.dev/problems/validation-error",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/leave-requests",
  "correlationId": "01JEX9…",
  "errors": [
    {
      "field": "endDate",
      "code": "DATE_BEFORE_START",
      "message": "End date must be on or after start date."
    }
  ]
}
```

Stable machine `code`s include `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VERSION_CONFLICT`, `DUPLICATE_CHECK_IN`, `NOT_CHECKED_IN`, `LEAVE_OVERLAP`, `INSUFFICIENT_LEAVE_BALANCE`, `INVALID_STATE_TRANSITION`, `RATE_LIMITED` and `ACCOUNT_LOCKED`. The UI switches on `code`, never on message text.

**Cross-tenant and unauthorized-resource reads return 404, not 403.** This keeps resources from other tenants or teams from being enumerated.

## 3. Endpoint catalogue (v1, initial)

| Area                 | Endpoints                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth                 | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /me/password`, `GET /me/sessions`, `DELETE /me/sessions/{id}`, `GET /auth/csrf`                                                                                                                                                                                                                                                                              |
| Me                   | `GET /me` (profile + roles + permissions for UX), `PATCH /me/profile` (permitted fields only)                                                                                                                                                                                                                                                                                                                                                                                                |
| Employees            | `GET/POST /employees`, `GET/PUT /employees/{id}`, `POST /employees/{id}/activate`, `POST /employees/{id}/deactivate`, `PUT /employees/{id}/manager`, `PUT /employees/{id}/roles`, `GET /employees/{id}/team`                                                                                                                                                                                                                                                                                 |
| Departments          | `GET/POST /departments`, `GET/PUT /departments/{id}`, `POST /departments/{id}/deactivate`, `PUT /departments/{id}/head`, `GET /departments/{id}/employees`                                                                                                                                                                                                                                                                                                                                   |
| Designations         | `GET/POST /designations`, `GET/PUT /designations/{id}`, `POST /designations/{id}/deactivate`                                                                                                                                                                                                                                                                                                                                                                                                 |
| Attendance           | `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /me/attendance?from&to`, `GET /me/attendance/today`, `GET /attendance/team?date`, `GET /attendance/organization?date`, `GET /attendance/summary?employeeId&month`, `POST /attendance/corrections`, `GET /attendance/corrections`, `POST /attendance/corrections/{id}/approve`, `POST /attendance/corrections/{id}/reject`                                                                                                    |
| Leave                | `GET /leave-types`, `POST/PUT /leave-types…` (admin), `GET/PUT /leave-policies…` (admin), `GET /me/leave-balances`, `GET /employees/{id}/leave-balances`, `POST /leave-requests/preview` (day count + balance impact), `POST /leave-requests`, `GET /me/leave-requests`, `GET /leave-requests/{id}`, `POST /leave-requests/{id}/cancel`, `GET /approvals/leave?status=PENDING`, `POST /leave-requests/{id}/approve`, `POST /leave-requests/{id}/reject`, `GET /leave-calendar?from&to&scope` |
| Holidays / schedules | `GET/POST /holidays`, `PUT/DELETE /holidays/{id}`, `GET/POST /work-schedules`, `PUT /employees/{id}/schedule`                                                                                                                                                                                                                                                                                                                                                                                |
| Dashboards           | `GET /dashboards/admin`, `GET /dashboards/manager`, `GET /dashboards/staff`                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Reports              | `GET /reports/{employees\|attendance\|attendance-monthly\|leave-utilization\|departments\|availability}` (JSON) and `.csv`                                                                                                                                                                                                                                                                                                                                                                   |
| Notifications        | `GET /me/notifications`, `GET /me/notifications/unread-count`, `POST /me/notifications/{id}/read`, `POST /me/notifications/read-all`                                                                                                                                                                                                                                                                                                                                                         |
| Audit                | `GET /audit-logs?entityType&entityId&actorId&from&to&cursor`                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Settings             | `GET/PUT /organization/settings`                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## 4. Frontend API layer

Superseded by **doc 11** (frontend architecture). In summary:

- The UI depends on service **ports** in `@hrms/data-access` and on frontend-owned models in `@hrms/domain`. It never depends on DTOs.
- `@hrms/adapter-rest` implements the ports over this contract (HTTP client, refresh, error normalization to `AppError`, DTO ⇄ model mappers, backend profiles).
- `@hrms/adapter-mock` implements the same ports for **demo mode**.
- One conformance test suite runs against both adapters.

Swapping the backend means keeping this spec, implementing it in the new backend, and pointing `NEXT_PUBLIC_API_BASE_URL` at it. No UI code changes.

## 5. Future MCP tool → endpoint map (design input only)

| Tool                         | Endpoint                                                   | Required permission    | Confirmation |
| ---------------------------- | ---------------------------------------------------------- | ---------------------- | ------------ |
| `get_employee_profile`       | `GET /employees/{id}` / `GET /me`                          | `employee:read:*`      | no           |
| `get_leave_balance`          | `GET /me/leave-balances`                                   | `leave:read:self`      | no           |
| `get_attendance_summary`     | `GET /attendance/summary`                                  | `attendance:read:*`    | no           |
| `get_team_attendance`        | `GET /attendance/team`                                     | `attendance:read:team` | no           |
| `get_pending_leave_requests` | `GET /approvals/leave?status=PENDING`                      | `leave:approve`        | no           |
| `submit_leave_application`   | `POST /leave-requests/preview` then `POST /leave-requests` | `leave:apply`          | **yes**      |
| `approve_leave_request`      | `POST /leave-requests/{id}/approve`                        | `leave:approve`        | **yes**      |
| `reject_leave_request`       | `POST /leave-requests/{id}/reject`                         | `leave:approve`        | **yes**      |
| `get_department_statistics`  | `GET /reports/departments`                                 | `report:read`          | no           |

The `preview` endpoint exists partly so a future AI tool can show the exact impact (days, balance after) before the user confirms.
