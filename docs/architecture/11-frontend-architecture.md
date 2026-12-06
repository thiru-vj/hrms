# 11 — Frontend Architecture: Demo / Live Modes and Backend Portability

## 1. Requirements this design answers

1. The frontend is built **first** and must be fully usable before any backend exists.
2. The login page offers a **mode selection**:
   - **Demo**: realistic sample data, no server.
   - **Live**: a real backend.
3. The live backend can be **Java, Node, Python or anything else**. Web and the future mobile app must work with all of them.
4. Web and mobile share as much non-UI code as possible.
5. The project will grow, so the folder structure must scale by feature and not by file type.

## 2. Layered architecture (ports and adapters on the client)

```mermaid
flowchart TB
    subgraph Apps["Apps (platform UI)"]
        WEB["apps/web<br/>Next.js pages + feature components"]
        MOB["apps/mobile<br/>Expo screens (future)"]
    end
    subgraph Core["Shared application core (no DOM, no React Native)"]
        APPCORE["@hrms/app-core<br/>session, mode, permissions,<br/>TanStack Query hooks per feature"]
        PORTS["@hrms/data-access<br/>service interfaces (ports), AppError,<br/>pagination, createServices()"]
        DOMAIN["@hrms/domain<br/>models, enums, permissions,<br/>pure business rules"]
    end
    subgraph Adapters["Data adapters (swappable)"]
        MOCK["@hrms/adapter-mock<br/>DEMO mode<br/>in-browser DB + rules"]
        REST["@hrms/adapter-rest<br/>LIVE mode<br/>HTTP + DTO mappers"]
        OTHER["@hrms/adapter-*<br/>future: GraphQL, gRPC-web…"]
    end
    SEED["@hrms/mock-data<br/>seed generator + personas"]
    CONTRACT["@hrms/api-contracts<br/>OpenAPI + generated DTO types"]
    BE[("Any backend<br/>Java · Node · Python")]

    WEB --> APPCORE
    MOB -.-> APPCORE
    APPCORE --> PORTS
    APPCORE --> DOMAIN
    PORTS --> DOMAIN
    MOCK -->|implements| PORTS
    REST -->|implements| PORTS
    OTHER -.->|implements| PORTS
    MOCK --> SEED
    MOCK --> DOMAIN
    REST --> CONTRACT
    REST --> BE
```

**The golden rule:** UI code knows only `@hrms/domain` models and `@hrms/app-core` hooks. It never knows which adapter is active, what the backend is written in, or what the JSON on the wire looks like.

| Layer                  | Knows about                                      | Must NOT know about                        |
| ---------------------- | ------------------------------------------------ | ------------------------------------------ |
| UI (pages, components) | domain models, app-core hooks, ui-web components | adapters, HTTP, DTOs, mock DB              |
| app-core               | ports, domain                                    | which adapter is active, DOM, React Native |
| data-access (ports)    | domain                                           | HTTP, storage, any adapter                 |
| adapter-rest           | ports, domain, api-contracts DTOs                | UI, mock data                              |
| adapter-mock           | ports, domain, mock-data                         | UI, HTTP                                   |
| domain                 | nothing (pure TS)                                | everything else                            |

## 3. Domain models vs DTOs

- **Domain models** (`@hrms/domain`) are owned by the frontend. They are shaped for the UI: `Employee`, `LeaveRequest`, `AttendanceDay` and so on, with `Date`-safe ISO strings and enums.
- **DTOs** (`@hrms/api-contracts`) describe the wire format of a backend.
- **Mappers** in each adapter convert DTO ⇄ model. If the Python backend returns `snake_case` and the Java one returns `camelCase`, only the mappers differ. Ideally there is no difference at all, because every backend implements the same OpenAPI contract.

## 4. Service ports (`@hrms/data-access`)

```ts
export interface HrmsServices {
  auth: AuthService;
  me: MeService;
  employees: EmployeeService;
  departments: DepartmentService;
  designations: DesignationService;
  attendance: AttendanceService;
  leave: LeaveService;
  approvals: ApprovalService;
  holidays: HolidayService;
  notifications: NotificationService;
  dashboards: DashboardService;
  reports: ReportService;
  audit: AuditService;
  settings: SettingsService;
}

export interface EmployeeService {
  list(query: EmployeeListQuery): Promise<Page<EmployeeSummary>>;
  get(id: EmployeeId): Promise<Employee>;
  create(input: CreateEmployeeInput): Promise<Employee>;
  update(id: EmployeeId, input: UpdateEmployeeInput): Promise<Employee>;
  deactivate(id: EmployeeId, input: DeactivateInput): Promise<Employee>;
  activate(id: EmployeeId): Promise<Employee>;
  // …
}
```

Every adapter must:

- Return domain models.
- Throw **only** `AppError { kind, code, message, fieldErrors?, correlationId? }`. `kind` is one of `validation | unauthenticated | forbidden | not_found | conflict | rate_limited | network | server`.
- Honor the same pagination, sorting and filter semantics.

The same `adapter-conformance` test suite (in `packages/data-access/testing`) runs against **both** the mock adapter and the REST adapter. This is what guarantees that demo mode behaves like live mode.

## 5. Demo mode (`@hrms/adapter-mock` + `@hrms/mock-data`)

### 5.1 How it works

```mermaid
sequenceDiagram
    participant U as User
    participant L as Login page
    participant S as Session store (app-core)
    participant F as createServices()
    participant M as Mock adapter
    participant DB as Mock DB (localStorage / AsyncStorage)

    U->>L: select "Demo", pick persona (Admin / Manager / Staff)
    L->>S: setMode('demo')
    S->>F: build services for 'demo' (dynamic import of adapter-mock)
    F->>M: createMockServices({ storage, clock, latency })
    M->>DB: load db, or seed via @hrms/mock-data if empty/outdated
    L->>M: auth.loginAsPersona('manager')
    M-->>S: session { user, permissions, mode: 'demo' }
    U->>L: navigates → pages use hooks → services.* → mock DB
```

### 5.2 The mock adapter is a small fake backend, not static JSON

- **Mock DB**: typed collections (`employees`, `attendance`, `leaveRequests`, `leaveBalances`, …) held in memory and persisted through a `StorageDriver`:
  - web: `localStorage` (key `hrms.demo.db.v{schemaVersion}`)
  - mobile: AsyncStorage
  - tests: in-memory
- **Business rules**: it reuses the pure rules from `@hrms/domain` (leave day calculation, overlap detection, balance check, approval workflow, attendance late/early evaluation). Applying for leave in demo mode therefore really reserves balance, appears in the manager's approval queue, and deducts on final approval.
- **Authorization**: it enforces the same permission matrix (`@hrms/domain/permissions`). A Staff persona calling an admin service gets `AppError(forbidden)`, and other users' resources return `not_found`, exactly as the real backend would. This keeps UI error handling honest.
- **Realism**: configurable latency (default 150–500 ms) and an optional fault injector (`?demoFault=network|server|slow`) to exercise loading and error states.
- **Reset**: "Reset demo data" in the user menu wipes and re-seeds the data.

### 5.3 Seed data (`@hrms/mock-data`)

`generateDemoDataset({ seed: 42, today })` generates the data deterministically. A fixed seed gives the same people every time. Dates are **relative to today**, so the demo always looks current.

| Collection          | Volume                                                                                                                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization        | 1 ("Lumen Works — Demo"), timezone configurable                                                                                                                                                     |
| Departments         | 8, with heads                                                                                                                                                                                       |
| Designations        | 15 in 4 levels                                                                                                                                                                                      |
| Employees           | ~48 (statuses mixed: active, on notice, inactive)                                                                                                                                                   |
| Demo personas       | Admin, Manager (6 direct reports), Staff (reports to the Manager)                                                                                                                                   |
| Work schedules      | 2 (General 09:30–18:30, Early 07:00–16:00)                                                                                                                                                          |
| Holidays            | ~12 for the current year                                                                                                                                                                            |
| Attendance          | Last 90 days for every active employee: ~85% on-time, ~8% late, ~3% early leave, ~2% missing check-out, plus leave/holiday days                                                                     |
| Leave               | Types: Casual, Sick, Earned, Unpaid. Balances for the current year; ~60 requests across PENDING, APPROVED, REJECTED and CANCELLED, with some pending at the manager step and some at the admin step |
| Notifications       | ~15 per persona                                                                                                                                                                                     |
| Audit logs          | ~200 entries                                                                                                                                                                                        |
| Correction requests | ~10                                                                                                                                                                                                 |

### 5.4 Guardrails

- A persistent **"Demo mode"** banner and badge are shown in the shell. Demo data never leaves the device.
- Demo personas need **no password**. Login shows persona cards, so no fake credentials end up in the code.
- The mock adapter is loaded with **dynamic `import()`**, so it is code-split. A deployment can disable demo mode with `NEXT_PUBLIC_DATA_MODES=live`, and then the chunk is never requested.
- Query cache keys are prefixed with the mode (`['demo', 'employees', …]`), and switching mode clears the cache and session, so demo and live data never mix.
- Demo mode simulates the backend; it never fakes success. Invalid operations fail in demo exactly as they would live.

## 6. Live mode (`@hrms/adapter-rest`)

- `HttpClient` handles the base URL from config, API version prefix, bearer token in memory, single-flight refresh on 401, correlation-ID header, CSRF header for cookie endpoints, timeouts and abort signals. It normalizes errors into `AppError`.
- `services/*.rest.ts` implement the ports by calling paths typed by `@hrms/api-contracts`. `mappers/*.mapper.ts` convert DTO ⇄ model.

### 6.1 Supporting different backends

A backend falls into one of these cases:

```mermaid
flowchart TD
    Q1{Does the backend implement<br/>the OpenAPI contract exactly?}
    Q1 -- yes --> A1[Use adapter-rest with the 'standard' profile.<br/>Only set API_BASE_URL.]
    Q1 -- "almost: paths/casing/pagination/auth style differ" --> A2[Add a BackendProfile in adapter-rest/profiles<br/>e.g. 'fastapi'. Override only what differs.]
    Q1 -- "no: different protocol (GraphQL, gRPC)" --> A3[Create a new package @hrms/adapter-graphql<br/>that implements the same ports.]
```

`BackendProfile` covers the common, small differences:

```ts
export interface BackendProfile {
  name: string; // 'standard' | 'fastapi' | …
  basePath: string; // '/api/v1'
  auth: 'cookie-refresh' | 'body-refresh';
  pagination: PaginationMapper; // page/size ⇄ offset/limit, response shape
  errors: ErrorMapper; // RFC 9457 ⇄ framework default
  casing: 'camel' | 'snake';
  overrides?: Partial<RouteOverrides>; // rare path differences
}
```

Selection is by config: `NEXT_PUBLIC_API_PROFILE=standard`. **The recommended path is still to make every backend implement the contract exactly** (doc 05). Profiles are a safety valve, not the plan.

## 7. Runtime configuration

| Variable                      | Example                 | Purpose                                                                         |
| ----------------------------- | ----------------------- | ------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_DATA_MODES`      | `demo,live`             | Modes offered on the login page (`demo` only during frontend-first development) |
| `NEXT_PUBLIC_DEFAULT_MODE`    | `demo`                  | Pre-selected mode                                                               |
| `NEXT_PUBLIC_API_BASE_URL`    | `http://localhost:8080` | Live backend URL                                                                |
| `NEXT_PUBLIC_API_PROFILE`     | `standard`              | Backend profile for adapter-rest                                                |
| `NEXT_PUBLIC_DEMO_LATENCY_MS` | `150-500`               | Mock latency range                                                              |

All variables are parsed and validated with Zod in `apps/web/src/config/env.ts`. The app fails fast on a bad configuration. Mobile reads the same keys through `expo-constants`.

## 8. Mode lifecycle rules

1. The mode is chosen on the login page and stored with the session (`localStorage: hrms.mode`). Tokens are **not** stored there.
2. Changing mode means logout, clearing the query cache, rebuilding the services, and going back to login.
3. If `live` is selected but the backend is unreachable, the login page shows "Server unavailable" with a "Try demo mode" link. It never silently falls back to demo.
4. Route guards check the session the same way in both modes.

## 9. What is shared with the future mobile app

| Shared as-is                                                                                                                                              | Platform-specific                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`, `data-access`, `adapter-rest`, `adapter-mock`, `mock-data`, `app-core` (hooks, session, permissions), `validation`, `ui-tokens`, `shared-utils` | `ui-web` (shadcn/Tailwind) vs. future `ui-native`; navigation (Next.js routes vs. Expo Router); `StorageDriver` implementation; secure token storage |

The mobile app therefore gets demo mode, live mode and every backend profile for free.
