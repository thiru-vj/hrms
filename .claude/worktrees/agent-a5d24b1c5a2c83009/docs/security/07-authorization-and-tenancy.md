# 07 — Authorization and Multi-Tenancy

## 1. Model: roles → permissions → scopes

Roles are coarse and permissions are fine-grained. The code checks **permissions**, never role names. This lets a future AI client receive a narrower permission set than its user without any code change.

| Permission                                                                       | ADMIN | MANAGER | STAFF |
| -------------------------------------------------------------------------------- | :---: | :-----: | :---: |
| `employee:read:self` / `employee:update:self` (permitted fields)                 |   ✓   |    ✓    |   ✓   |
| `employee:read:team`                                                             |   ✓   |    ✓    |       |
| `employee:read:any`, `employee:create`, `employee:update`, `employee:deactivate` |   ✓   |         |       |
| `employee:assign-manager`, `user:assign-roles`                                   |   ✓   |         |       |
| `department:manage`, `designation:manage`                                        |   ✓   |         |       |
| `department:read`, `designation:read`                                            |   ✓   |    ✓    |   ✓   |
| `attendance:self` (check-in/out, own history, request correction)                |   ✓   |    ✓    |   ✓   |
| `attendance:read:team`, `attendance:correction:review` (team)                    |   ✓   |    ✓    |       |
| `attendance:read:any`                                                            |   ✓   |         |       |
| `leave:apply`, `leave:read:self`, `leave:cancel:self`                            |   ✓   |    ✓    |   ✓   |
| `leave:approve` (scope resolved per request, see §3)                             |   ✓   |    ✓    |       |
| `leave:read:team`                                                                |   ✓   |    ✓    |       |
| `leave:policy:manage`, `leave:balance:adjust`, `leave:read:any`                  |   ✓   |         |       |
| `holiday:manage`, `settings:manage`, `schedule:manage`                           |   ✓   |         |       |
| `report:read:team`                                                               |   ✓   |    ✓    |       |
| `report:read:any`                                                                |   ✓   |         |       |
| `audit:read`                                                                     |   ✓   |         |       |

MANAGER is a superset of STAFF, and managers are employees who also apply for leave. The role-to-permission mapping lives in code (`RolePermissions`) in v1. A future `role_permissions` table can replace it without touching call sites.

## 2. Enforcement layers

```mermaid
flowchart TB
    R[Request] --> F1[1. Authentication filter<br/>verify JWT signature, exp, aud, security stamp, denylist]
    F1 --> F2[2. Tenant binding<br/>TenantContext = token.org<br/>SET LOCAL app.org_id]
    F2 --> F3[3. Endpoint rules<br/>authenticated; coarse permission via @PreAuthorize on service methods]
    F3 --> F4[4. Resource policy in application service<br/>e.g. LeaveAccessPolicy.assertCanApprove(actor, request)]
    F4 --> F5[5. Data scoping<br/>queries built with Scope SELF / TEAM / ORG]
    F5 --> DB[(PostgreSQL<br/>Hibernate @TenantId + RLS)]
```

1. **Authentication.** Spring Security OAuth2 Resource Server (JWT) with custom validators for `sst` and `jti`.
2. **Tenant binding.** The organization ID comes **only** from the verified token. Any `organizationId` in a body or query parameter is ignored or rejected.
3. **Coarse permission.** `@PreAuthorize("hasAuthority('leave:approve')")` goes on **application service methods**, not controllers, so every inbound adapter (REST today, a jobs runner, and anything else later) is covered.
4. **Resource-level policy.** Each module has an `*AccessPolicy` that answers questions such as "can actor X read employee Y?" (self, or Y is a direct report of X, or X has `employee:read:any`). On failure the policy throws `ResourceNotFoundException`, which maps to 404 and prevents enumeration.
5. **Data scoping for lists.** `EmployeeQueryService.search(criteria, actor)` derives `Scope` from the actor's permissions. A manager's search is filtered to `reporting_manager_id = actor.employeeId` at the SQL level, not by filtering results afterwards.

## 3. Leave approval authorization

- On submission, the workflow is **snapshotted** from the default `approval_policy` (`[REPORTING_MANAGER, ORG_ADMIN]`):
  - Step 1 is assigned to the applicant's reporting manager at submission time. If the applicant has no manager, or the manager is inactive, the step is `SKIPPED`.
  - Step 2 is assigned to the `ORG_ADMIN` pool, and any admin may act.
- **Self-approval is forbidden.** An approver can never act on their own request. If an admin applies, step 2 requires a _different_ admin.
- The actor may act only if the request is `PENDING`, the current step is `PENDING`, and the actor is the assigned approver (or in the admin pool for an admin step). Admins may also act on a manager step as an override, and the audit records this as `override=true`.
- Concurrent approvals are serialized by `@Version` on `leave_requests` plus the balance row lock. The losing transaction gets `409 VERSION_CONFLICT`. The ledger's unique constraint is the final guard against double deduction.

## 4. Multi-tenancy

**Strategy:** shared database, shared schema, discriminator column `organization_id` (ADR-0004).

| Layer                   | Mechanism                                                                                                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request                 | `TenantContext` is populated from the JWT `org` claim. It is cleared in `finally`. Async consumers restore it from the event's `organizationId`.                                                                     |
| ORM                     | Hibernate `@TenantId` on `BaseTenantEntity` makes Hibernate add `organization_id = ?` to every entity query and set it on insert automatically.                                                                      |
| Database                | **Row-Level Security** on all tenant tables. A transaction-scoped `set_config('app.org_id', ?, true)` runs at transaction start. The app DB role has no `BYPASSRLS`. This protects native and reporting queries too. |
| Schema                  | Composite FKs including `organization_id` make cross-tenant references impossible.                                                                                                                                   |
| Cache keys              | Every Redis key is prefixed `org:{orgId}:`.                                                                                                                                                                          |
| Messaging               | Every message carries `organizationId`, and consumers bind it before touching data.                                                                                                                                  |
| Platform admin (future) | A separate role and DB role with explicit tenant switching. It is not part of v1.                                                                                                                                    |

### Mandatory tenant-isolation tests (Testcontainers, real PostgreSQL)

- User of org A requests `GET /employees/{idInOrgB}` → 404.
- User of org A sends `organizationId: B` in a create payload → ignored; the row is created in A (or the request is rejected with 400).
- Manager in org A approves a leave request ID from org B → 404, and nothing changes.
- A repository-level native query run with `app.org_id = A` cannot see B's rows (RLS test).
- A reporting CSV for org A contains no B rows.
- An org A token whose `org` claim is tampered with fails signature validation → 401.

## 5. Frontend's role

`GET /me` returns `roles` and `permissions` **for UX only**: hiding nav items, disabling buttons, route guards. A `<Can permission="leave:approve">` component and a `usePermission()` hook consume it. The backend never trusts any of it.
