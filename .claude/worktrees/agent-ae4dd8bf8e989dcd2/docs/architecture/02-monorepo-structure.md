# 02 — Monorepo Structure and Dependency Rules

> Revised: frontend-first, demo/live data modes, backend-agnostic (Java / Node / Python). See doc 11 for the reasoning.

## 1. Top level

```
hrms-platform/
├─ apps/                      Deployable frontends
│  ├─ web/                    Next.js (App Router), built first
│  └─ mobile/                 Expo / React Native (future; README only for now)
├─ packages/                  Shared TypeScript libraries (platform-neutral unless named -web/-native)
├─ backends/                  Interchangeable server implementations of ONE API contract
│  ├─ README.md               Conformance rules every backend must follow
│  ├─ java-spring/            Reference backend (Maven; outside the pnpm workspace)
│  ├─ node-nest/              Optional alternative (would join the pnpm workspace)
│  └─ python-fastapi/         Optional alternative (Poetry/uv; outside pnpm)
├─ integrations/
│  └─ mcp-server/             Future MCP server (README only for now)
├─ tooling/
│  ├─ contract-tests/         Backend-agnostic API conformance suite (runs against any BASE_URL)
│  ├─ generators/             Plop templates: new feature, new service, new package
│  └─ scripts/                Repo scripts (codegen, reset, release)
├─ infrastructure/
│  ├─ docker/                 compose files: postgres, redis, rabbitmq, mailpit
│  ├─ database/               init roles/extensions (shared by all backends)
│  ├─ redis/  rabbitmq/
│  └─ deployment/
├─ docs/
│  ├─ architecture/  database/  api/  security/  decisions/
│  └─ implementation/         Batch-by-batch build plan
├─ .github/workflows/
├─ package.json  pnpm-workspace.yaml  turbo.json
├─ .env.example  .editorconfig  .prettierrc  .nvmrc
└─ README.md
```

The workspace covers `apps/*`, `packages/*`, `tooling/*`, `integrations/*`, and `backends/node-*` only. Java and Python backends keep their own build tools and never need pnpm.

## 2. Packages

| Package                      | Name                      | Platform      | Purpose                                                                                                                                                 |
| ---------------------------- | ------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/domain`            | `@hrms/domain`            | neutral       | Domain models, enums, branded IDs, permission matrix, **pure business rules**                                                                           |
| `packages/data-access`       | `@hrms/data-access`       | neutral       | Service **ports** (interfaces), `AppError`, pagination/query types, `StorageDriver` interface, `createServices()` factory, adapter conformance test kit |
| `packages/adapter-mock`      | `@hrms/adapter-mock`      | neutral       | Demo-mode implementation: mock DB, persistence, latency/faults, permission guard                                                                        |
| `packages/adapter-rest`      | `@hrms/adapter-rest`      | neutral       | Live-mode implementation: HTTP client, auth/refresh, backend profiles, DTO mappers                                                                      |
| `packages/mock-data`         | `@hrms/mock-data`         | neutral       | Deterministic seed generator, demo personas, test factories                                                                                             |
| `packages/api-contracts`     | `@hrms/api-contracts`     | neutral       | OpenAPI spec (source of truth for every backend) + generated TS DTO types                                                                               |
| `packages/app-core`          | `@hrms/app-core`          | React, no DOM | Session and mode store, services provider, query client, per-feature query/mutation hooks, permission hooks                                             |
| `packages/validation`        | `@hrms/validation`        | neutral       | Zod schemas for forms and inputs                                                                                                                        |
| `packages/ui-tokens`         | `@hrms/ui-tokens`         | neutral       | Design tokens → CSS variables + JS object                                                                                                               |
| `packages/ui-web`            | `@hrms/ui-web`            | web           | shadcn/ui-based design system components                                                                                                                |
| `packages/ui-native`         | `@hrms/ui-native`         | native        | Future: React Native design system                                                                                                                      |
| `packages/shared-utils`      | `@hrms/shared-utils`      | neutral       | Dates/time zones, formatting, CSV, id helpers, `invariant`                                                                                              |
| `packages/config-eslint`     | `@hrms/eslint-config`     | —             | Lint presets incl. boundary rules                                                                                                                       |
| `packages/config-typescript` | `@hrms/typescript-config` | —             | `base`, `library`, `nextjs`, `react-native` tsconfigs                                                                                                   |
| `packages/config-vitest`     | `@hrms/vitest-config`     | —             | Shared test config                                                                                                                                      |

## 3. Dependency graph (enforced)

```mermaid
flowchart LR
    web[apps/web] --> app-core
    web --> ui-web
    web --> validation
    web --> domain
    web --> shared-utils
    web -. dynamic import .-> adapter-mock
    web --> adapter-rest
    mobile[apps/mobile] -.-> app-core
    mobile -.-> ui-native
    app-core --> data-access
    app-core --> domain
    adapter-mock --> data-access
    adapter-mock --> mock-data
    adapter-mock --> domain
    adapter-rest --> data-access
    adapter-rest --> api-contracts
    adapter-rest --> domain
    mock-data --> domain
    data-access --> domain
    validation --> domain
    ui-web --> ui-tokens
    ui-web --> shared-utils
    ui-native -.-> ui-tokens
    domain --> shared-utils
```

| Rule                                                                                                       | Enforcement                                              |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| UI code (`apps/*/src/features`, `app`, `ui-web`) never imports `adapter-*`, `mock-data` or `api-contracts` | ESLint `no-restricted-imports` in the `app` preset       |
| Only the composition root (`apps/web/src/lib/services.ts`) imports adapters                                | Same rule, with that single file exempted                |
| `fetch` and axios only inside `adapter-rest/src/http`                                                      | ESLint `no-restricted-globals` / `no-restricted-imports` |
| Neutral packages use no DOM, `next/*` or `react-native`                                                    | tsconfig `lib: ["ES2023"]` + ESLint                      |
| `packages/*` never import `apps/*`                                                                         | Turborepo boundaries + ESLint                            |
| Features import other features only through their `index.ts`                                               | ESLint `import/no-internal-modules` pattern              |

## 4. `apps/web` in detail

```
apps/web/
├─ src/
│  ├─ app/                                 ROUTES ONLY: thin files that compose features
│  │  ├─ layout.tsx                        <html>, fonts, <RootProviders>
│  │  ├─ globals.css                       Tailwind + @hrms/ui-tokens css
│  │  ├─ not-found.tsx  error.tsx  global-error.tsx
│  │  ├─ (public)/
│  │  │  ├─ layout.tsx                     AuthLayout (centered card)
│  │  │  ├─ login/page.tsx                 → features/auth  <LoginScreen/> (mode selector)
│  │  │  ├─ forgot-password/page.tsx
│  │  │  └─ reset-password/page.tsx
│  │  └─ (workspace)/
│  │     ├─ layout.tsx                     <AuthGuard><AppShell>
│  │     ├─ dashboard/page.tsx
│  │     ├─ profile/page.tsx
│  │     ├─ employees/page.tsx
│  │     ├─ employees/new/page.tsx
│  │     ├─ employees/[employeeId]/page.tsx
│  │     ├─ employees/[employeeId]/edit/page.tsx
│  │     ├─ departments/page.tsx  departments/[departmentId]/page.tsx
│  │     ├─ designations/page.tsx
│  │     ├─ attendance/page.tsx  attendance/team/page.tsx
│  │     ├─ attendance/organization/page.tsx  attendance/corrections/page.tsx
│  │     ├─ leave/page.tsx  leave/calendar/page.tsx
│  │     ├─ approvals/page.tsx
│  │     ├─ holidays/page.tsx
│  │     ├─ reports/page.tsx  reports/[reportType]/page.tsx
│  │     ├─ notifications/page.tsx
│  │     ├─ audit-logs/page.tsx
│  │     └─ settings/{company,schedules,leave-types,leave-policies}/page.tsx
│  │
│  ├─ features/                            BUSINESS FEATURES (one folder each)
│  │  ├─ auth/
│  │  │  ├─ components/  LoginScreen.tsx  ModeSelector.tsx  DemoPersonaPicker.tsx
│  │  │  │               LiveLoginForm.tsx  ForgotPasswordForm.tsx  ResetPasswordForm.tsx
│  │  │  ├─ hooks/       useLoginFlow.ts
│  │  │  ├─ schemas/     login.schema.ts
│  │  │  └─ index.ts
│  │  ├─ dashboard/      components/{admin,manager,staff}/…  widgets/  index.ts
│  │  ├─ employees/      components/  hooks/  schemas/  columns/  utils/  index.ts
│  │  ├─ departments/  designations/  profile/  attendance/  leave/  approvals/
│  │  ├─ holidays/  notifications/  reports/  audit/  settings/
│  │  └─ (each follows the same template, see §5)
│  │
│  ├─ shell/                               APP CHROME
│  │  ├─ AppShell.tsx  Sidebar.tsx  Topbar.tsx  Breadcrumbs.tsx  UserMenu.tsx
│  │  ├─ DemoModeBanner.tsx  ModeBadge.tsx  ThemeToggle.tsx  NotificationBell.tsx
│  │  ├─ AuthGuard.tsx  PermissionGuard.tsx
│  │  └─ navigation.ts                     nav items + required permissions
│  │
│  ├─ shared/                              APP-WIDE REUSABLE (not business-specific)
│  │  ├─ components/  PageHeader  DataTable/  StatCard  ChartCard  EmptyState
│  │  │               ErrorState  ConfirmDialog  FormDrawer  DateRangePicker
│  │  ├─ hooks/       useUrlState.ts  useDebounce.ts  useMediaQuery.ts
│  │  └─ utils/
│  │
│  ├─ providers/      RootProviders.tsx  ThemeProvider.tsx  QueryProvider.tsx
│  │                  ServicesBridge.tsx (binds app-core to web adapters)  ToastProvider.tsx
│  │
│  ├─ lib/
│  │  ├─ services.ts                       COMPOSITION ROOT: mode → adapter (only file importing adapters)
│  │  ├─ storage.ts                        web StorageDriver (localStorage)
│  │  └─ routes.ts                         typed route builders
│  │
│  └─ config/
│     ├─ env.ts                            zod-validated public env
│     └─ app.config.ts
├─ e2e/                                    Playwright (runs in demo mode: no backend needed)
│  ├─ fixtures/  auth.setup.ts
│  └─ specs/{admin,manager,staff}/*.spec.ts
├─ public/
├─ next.config.ts  tsconfig.json  eslint.config.mjs  vitest.config.ts  playwright.config.ts
└─ package.json
```

## 5. Feature template (web)

```
features/<feature>/
├─ components/      UI for this feature only (presentational + container)
├─ hooks/           UI-only hooks (table state, form wiring). Data hooks live in app-core
├─ schemas/         form schemas composed from @hrms/validation
├─ columns/         TanStack Table column defs (list features)
├─ utils/           view helpers (labels, formatters)
├─ constants.ts
└─ index.ts         the ONLY import surface for other code
```

Data fetching for a feature lives in `packages/app-core/src/features/<feature>/` so that **mobile reuses it**:

```
packages/app-core/src/
├─ config/          RuntimeConfig, DataMode
├─ session/         session store, useSession, useCurrentUser, useDataMode
├─ services/        ServicesContext, useServices, ServicesProvider
├─ query/           createQueryClient, key factory (mode-prefixed)
├─ permissions/     usePermission, <Can/>
└─ features/
   ├─ employees/    keys.ts  queries.ts (useEmployees, useEmployee)  mutations.ts
   ├─ leave/        keys.ts  queries.ts  mutations.ts
   └─ …
```

## 6. Adapters and seed data in detail

```
packages/data-access/src/
├─ services/        auth.service.ts  employee.service.ts  …  index.ts (HrmsServices)
├─ errors/          app-error.ts  error-codes.ts
├─ common/          page.ts  list-query.ts  sort.ts
├─ storage/         storage-driver.ts
├─ factory/         create-services.ts (DataMode → loader)
└─ testing/         conformance/ (shared suites every adapter must pass)

packages/adapter-mock/src/
├─ db/              schema.ts  mock-db.ts  persistence.ts  migrate.ts
├─ engine/          actor.ts  guard.ts  latency.ts  faults.ts  paginate.ts  query.ts  ids.ts
├─ services/        auth.mock.ts  employees.mock.ts  attendance.mock.ts  leave.mock.ts  …
└─ create-mock-services.ts

packages/adapter-rest/src/
├─ http/            http-client.ts  token-manager.ts  refresh.ts  csrf.ts  errors.ts
├─ profiles/        standard.ts  index.ts   (add fastapi.ts / express.ts only if needed)
├─ mappers/         employee.mapper.ts  leave.mapper.ts  …
├─ services/        auth.rest.ts  employees.rest.ts  …
└─ create-rest-services.ts

packages/mock-data/src/
├─ seed/            generate.ts  organization.ts  departments.ts  designations.ts
│                   employees.ts  schedules.ts  holidays.ts  attendance.ts
│                   leave.ts  notifications.ts  audit.ts
├─ personas.ts      demo Admin / Manager / Staff
├─ random.ts        seeded PRNG
└─ factories/       buildEmployee(), buildLeaveRequest() … for tests

packages/domain/src/
├─ ids.ts           branded IDs
├─ models/          employee.ts  department.ts  designation.ts  attendance.ts
│                   leave.ts  holiday.ts  notification.ts  audit.ts  user.ts  organization.ts
├─ enums/
├─ permissions/     permissions.ts  role-permissions.ts  can.ts
└─ rules/
   ├─ leave/        count-leave-days.ts  overlap.ts  balance.ts  workflow.ts
   └─ attendance/   work-date.ts  evaluate-day.ts
```

## 7. Scaling conventions

- **A new feature** is a folder in `apps/web/src/features`, a folder in `app-core/src/features`, a port in `data-access`, a mock implementation and a REST implementation. `pnpm gen feature <name>` scaffolds all five from Plop templates.
- **A new backend** is a folder in `backends/`, implementing `packages/api-contracts`, and it must pass `tooling/contract-tests`.
- **A new client protocol** is a new `packages/adapter-<name>` that must pass the `data-access` conformance suite.
- **A new platform** is a new `apps/<name>` that reuses `app-core` and adds its own UI package.
- **File naming**: `kebab-case.ts` for modules, `PascalCase.tsx` for components, `*.mock.ts` / `*.rest.ts` / `*.mapper.ts` / `*.schema.ts` / `*.test.ts` suffixes.
