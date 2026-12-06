# 01 — Architecture Overview

Status: **Proposed** (Phase 0 deliverable, needs review before Phase 1 starts)

## 1. Goals

| Goal                                             | How the architecture addresses it                                                                                                                                                                                                                                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enterprise-grade HRMS for multiple organizations | Shared-schema multi-tenancy with `organization_id` on every tenant-owned row, enforced in three layers (see doc 07).                                                                                                                                                         |
| Frontend independent of the backend technology   | Contract-first OpenAPI. The UI talks only to service ports (`@hrms/data-access`). Swappable adapters implement those ports: **demo** (in-browser mock) and **live** (REST). Any backend (Java, Node, Python) that implements the contract is a drop-in replacement (doc 11). |
| Business logic independent of transport          | Controllers (and later MCP tools) are thin adapters. Every use case lives in an application service that does its own authorization.                                                                                                                                         |
| Future mobile app                                | Platform-neutral packages (`domain`, `data-access`, `adapter-*`, `mock-data`, `app-core`, `validation`, `ui-tokens`, `shared-utils`) carry no DOM or Next.js imports.                                                                                                        |
| Future MCP / AI                                  | A separate deployable (`integrations/mcp-server`) that calls the public REST API with a delegated user token. The core backend gets no AI dependency.                                                                                                                        |
| Maintainability                                  | Modular monolith (Spring Modulith) with boundaries checked at build time; feature-sliced frontend; ADRs for decisions.                                                                                                                                                       |

## 2. System context

```mermaid
flowchart LR
    subgraph Clients
        WEB[Next.js Web App]
        MOB[React Native App<br/><i>future</i>]
        AI[AI Assistant / MCP Client<br/><i>future</i>]
    end

    MCP[HRMS MCP Server<br/><i>future, separate deployable</i>]

    subgraph Core["HRMS Core (Spring Boot modular monolith)"]
        API[REST API /api/v1]
        SVC[Application services<br/>authorization + business rules]
        API --> SVC
    end

    WEB -- HTTPS REST + JWT --> API
    MOB -- HTTPS REST + JWT --> API
    AI -- MCP --> MCP
    MCP -- HTTPS REST + delegated user JWT --> API

    SVC --> PG[(PostgreSQL)]
    SVC --> RD[(Redis)]
    SVC -- outbox --> MQ[[RabbitMQ]]
    MQ --> NW[Notification consumers<br/>in-app + email]
    NW --> SMTP[(SMTP)]
```

Every client, including the future MCP server, enters through the same REST API and the same application services. No client gets a back door to the database.

## 3. Runtime topology (initial release)

| Component                            | Technology                                                                                                                                       | Notes                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web`                           | Next.js (App Router), React, TypeScript                                                                                                          | Can be deployed on Vercel or in a container. Demo mode (mock adapter) or Live mode (REST adapter), selected on the login page. |
| `backends/<impl>`                    | Reference: Java + Spring Boot + Spring Modulith. Node or Python backends are possible against the same contract. Versions are chosen in Stage D. | One deployable. Runs HTTP plus background consumers. Scales horizontally and keeps no state in the process.                    |
| PostgreSQL 17                        | Primary store                                                                                                                                    | Flyway migrations. Row-Level Security as defense in depth.                                                                     |
| Redis 7                              | Rate-limit buckets, token denylist, security-stamp cache, short-lived caches                                                                     | Not a source of truth.                                                                                                         |
| RabbitMQ 4                           | Asynchronous notifications and integration events                                                                                                | Fed by a transactional outbox, so no event is lost when a transaction commits.                                                 |
| Mailpit (dev) / SMTP provider (prod) | Email                                                                                                                                            | Behind the `EmailSender` port.                                                                                                 |

> Version policy: frontend versions are pinned in B01. Backend technology and versions are decided at the start of Stage D (B31) and recorded in an ADR. The backend diagrams in this doc use the Java reference backend as the example; the design (modules, tenancy, auth) applies to any backend.

## 4. Layering inside the backend

```mermaid
flowchart TB
    subgraph Adapters["Inbound adapters (transport)"]
        REST[REST controllers<br/>implement generated OpenAPI interfaces]
        JOBS[Scheduled jobs]
        CONS[Message consumers]
        FMCP[MCP tools<br/><i>future: in a separate app, via REST</i>]
    end
    subgraph App["Application layer"]
        UC[Use-case services<br/>@Transactional, authorization, orchestration]
        POL[Access policies<br/>resource-level checks]
    end
    subgraph Domain["Domain layer"]
        AGG[Aggregates and domain rules<br/>LeaveRequest, LeaveBalance, AttendanceRecord ...]
        EV[Domain events]
    end
    subgraph Infra["Outbound adapters"]
        JPA[JPA repositories]
        OUT[Outbox → RabbitMQ]
        MAIL[Email sender]
        CACHE[Redis]
    end
    REST --> UC
    JOBS --> UC
    CONS --> UC
    FMCP -.-> REST
    UC --> POL
    UC --> AGG
    AGG --> EV
    UC --> JPA
    UC --> OUT
```

Rules:

1. **Controllers contain no business logic.** They map transport DTOs to commands, call one application service method, and map the result back.
2. **Application services are the authorization boundary.** They read the caller from `ActorContext` (built from the verified JWT) and never from request parameters. A future MCP path inherits every rule because it ends up in the same method.
3. **Domain objects enforce invariants** (for example "a leave request can only be approved while it is PENDING at the step assigned to this approver").
4. **Persistence entities never leave the module.** REST DTOs are generated from OpenAPI. Other modules see only the module's public API types.

## 5. Readiness for MCP and AI (design only; nothing is built now)

| Requirement                         | Design decision that already satisfies it                                                                                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MCP must not touch repositories     | The MCP server is a **separate process** with no database credentials. It can only call `/api/v1`.                                                                                                                                                                     |
| No bypass of Spring Security        | The MCP server obtains a **user-delegated access token** (OAuth 2.1 authorization-code + PKCE, as the MCP authorization spec requires). The backend sees a normal user.                                                                                                |
| Tenant isolation                    | The tenant comes from the token's `org` claim, exactly as for web users.                                                                                                                                                                                               |
| Sensitive actions need confirmation | The MCP layer asks the user to confirm (elicitation). The backend also supports scoped tokens: an AI client can get a token without `leave:approve` unless the user explicitly grants it. Permissions are designed fine-grained from day one for this reason (doc 07). |
| Audit of AI-triggered actions       | Every audit record stores `channel` (`WEB`, `MOBILE`, `API`, `MCP`) and `client_id`, both taken from the token. No schema change is needed later.                                                                                                                      |
| Validated inputs and outputs        | Tool schemas are derived from the same OpenAPI contract. The backend validates again regardless.                                                                                                                                                                       |
| Core works without MCP              | The core has no compile-time or runtime dependency on the MCP server.                                                                                                                                                                                                  |

The future tools map one-to-one to existing endpoints. For example, `get_leave_balance` maps to `GET /api/v1/me/leave-balances` and `approve_leave_request` maps to `POST /api/v1/leave-requests/{id}/approve`. Doc 05 keeps that mapping table so the contract is designed with these tools in mind.

## 6. Cross-cutting concerns

| Concern                | Approach                                                                                                                                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Correlation            | `X-Correlation-Id` is accepted, or generated if absent. It is stored in MDC, echoed in the response header, and included in Problem Details, audit rows and outbound messages.                                        |
| Time                   | All instants are stored as `timestamptz` in UTC. Business dates (`work_date`, leave dates) are `date` values computed in the organization's or employee's IANA time zone. An injectable `Clock` keeps logic testable. |
| Idempotency            | `Idempotency-Key` header on non-idempotent critical POSTs (check-in, apply leave, approve/reject). Keys and responses are stored in Redis for 24 h.                                                                   |
| Optimistic concurrency | `@Version` on aggregates. Update DTOs carry `version`; a mismatch returns `409 CONFLICT`.                                                                                                                             |
| Pessimistic locking    | `SELECT … FOR UPDATE` only on hot rows such as the leave balance during approval.                                                                                                                                     |
| Observability          | Actuator (health, readiness, metrics) with Micrometer to Prometheus, and OpenTelemetry tracing. Logs are structured JSON. A log filter masks secrets.                                                                 |
| Configuration          | Environment variables / Spring profiles (`local`, `test`, `prod`). Secrets never go into git; local defaults live in `.env.example`.                                                                                  |
