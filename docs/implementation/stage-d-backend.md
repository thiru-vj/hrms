# Stage D — Backend (B31–B39)

These batches are **technology-neutral**. Pick one backend from `backends/` (Java Spring is the reference; Node/NestJS or Python/FastAPI also work) and build it to the contract from B29. The design in docs 03, 04, 06 and 07 applies whatever the language. The tech-specific choices for each backend go in `backends/<name>/README.md` and an ADR when you start B31.

Every backend batch ends with the same check:

```
tooling/contract-tests  →  BASE_URL=http://localhost:8080 pnpm --filter contract-tests test --grep "<area>"
web app in Live mode    →  same journeys as Demo mode work end-to-end
```

---

## B31 — Backend foundation · L

**Tasks**

- [ ] Create the project under `backends/<name>/` with its own build tool, a Dockerfile and a README.
- [ ] `infrastructure/docker/docker-compose.yml`: PostgreSQL, Redis, RabbitMQ, Mailpit, with healthchecks.
- [ ] `infrastructure/database/init/`: the `hrms_owner` and `hrms_app` roles, plus the extensions (`btree_gist`, `citext`, `pgcrypto`).
- [ ] Module layout matching doc 03 (auth, organization, employee, department, designation, attendance, leave, notification, reporting, audit, shared), with boundary checks in that ecosystem:
  - Spring Modulith
  - dependency-cruiser for Nest
  - import-linter for Python
- [ ] Cross-cutting pieces:
  - migrations tool
  - RFC 9457 errors
  - correlation-ID middleware
  - structured logs with secret masking
  - health endpoint
  - injectable clock
  - UUIDv7
- [ ] Serve the bundled OpenAPI spec at `/api/docs`.
- [ ] Create `tooling/contract-tests` (Vitest + a fetch client + generated types), configured by `BASE_URL`.

**Done when**

- [ ] `docker compose up` plus the backend start cleanly. The health check passes and the contract-test smoke suite runs.

## B32 — Tenancy + authentication · L

**Tasks**

- [ ] Migrations for organizations, user_accounts, user_roles, refresh_tokens and password_reset_tokens.
- [ ] Tenant context from the token, ORM-level tenant filter and Postgres RLS (doc 07 §4).
- [ ] Login, refresh rotation with reuse detection, logout, CSRF, sessions, forgot/reset/change password, lockout, rate limits and JWKS (doc 06).
- [ ] Bootstrap command that creates the first organization and admin. There is no public signup.
- [ ] Tests: every auth flow, token reuse, lockout, cross-tenant token tampering.

## B33 — Authorization + users/roles · M

**Tasks**

- [ ] Permission matrix: the **same list** as `@hrms/domain/permissions`. Add a test that compares it with an exported JSON from the domain package.
- [ ] Service-layer permission checks, resource policies, and scope-filtered queries.
- [ ] `/me` endpoint.
- [ ] Role assignment, audited.

## B34 — Org structure · L

**Tasks**

- [ ] Departments, designations and employees: migrations, services, endpoints, employee code sequence, manager-cycle check, head assignment, activation/deactivation (which also disables the account).
- [ ] Tests: CRUD, validation, optimistic locking, manager scoping, the **cross-tenant suite**.

## B35 — Calendar: holidays + schedules · M

**Tasks**

- [ ] Holidays, work schedules and effective-dated assignments (exclusion constraint).
- [ ] `WorkCalendar` service used by attendance and leave.

## B36 — Attendance · L

**Tasks**

- [ ] Records with the unique `(employee, work_date)` constraint, plus idempotent check-in/out.
- [ ] Evaluation identical to `@hrms/domain/rules/attendance`. Port the same table-driven test cases.
- [ ] Missing-checkout job (single-instance lock), corrections workflow, team and organization views, monthly summary.
- [ ] Tests: zones and DST, concurrent check-in, invalid check-out.

## B37 — Leave + approvals · L

**Tasks**

- [ ] Types, policies, balances, ledger, requests and approval steps (doc 04 §4).
- [ ] Slot-range exclusion constraint, preview endpoint, approval state machine, no self-approval, cancel/restore.
- [ ] Yearly grant and carry-forward job.
- [ ] Tests: port the domain test cases, **concurrent double-approve** (exactly one `DEDUCT`), balance reconciliation.

## B38 — Notifications (async) + audit · L

**Tasks**

- [ ] Transactional outbox → RabbitMQ topology: `hrms.events` exchange, per-consumer queues, retry queues with TTL, DLQ (`infrastructure/rabbitmq/definitions.json`).
- [ ] Idempotent consumers create in-app notifications and send email (Mailpit locally).
- [ ] Attendance reminder and holiday notification jobs.
- [ ] Audit recorder in the same transaction for every sensitive action. Append-only grants, query endpoint.

## B39 — Dashboards + reports; go live · M

**Tasks**

- [ ] Reporting views, the three dashboard endpoints, report endpoints and streaming CSV.
- [ ] Run the **entire contract-test suite**, then all Playwright journeys in **Live** mode (`E2E_MODE=live`).
- [ ] Seed script for a live demo organization that reuses `@hrms/mock-data` output through the API, never through direct DB inserts.

**Done when**

- [ ] The same Playwright suite passes in both Demo and Live modes.
