# Stage A — Frontend Foundation (B01–B10)

At the end of Stage A you can open the web app, choose **Demo** on the login page, pick a persona and land in a themed app shell whose sidebar matches that role. Every request is served by the mock adapter.

---

## B01 — Monorepo setup · M

**Goal:** an empty but working workspace with shared tooling.
**Depends on:** nothing.

**Create**

```
package.json  pnpm-workspace.yaml (with dependency catalog)  turbo.json  .nvmrc
.editorconfig  .gitattributes  .prettierrc.json  .prettierignore  .gitignore
.env.example  .lintstagedrc.mjs  commitlint.config.mjs  .husky/{pre-commit,commit-msg}
packages/config-typescript/{base,library,react-library,web-library,nextjs,react-native}.json
packages/config-eslint/{base,boundaries,library,react,next,index}.js
packages/config-vitest/vitest.preset.{js,d.ts}
tooling/generators/plopfile.mjs + templates/package/*   (`pnpm gen package …`)
apps/mobile/README.md  integrations/mcp-server/README.md  backends/README.md
```

**Tasks**

- [x] Fix pnpm locally (a PowerShell profile function routes `pnpm` through corepack). Pin `packageManager` (`pnpm@10.34.9`).
- [x] Set the workspace globs: `apps/*`, `packages/*`, `tooling/*`, `integrations/*`, `backends/node-*`.
- [x] Add turbo pipelines: `build`, `dev`, `lint`, `typecheck`, `test`, `test:e2e`, `clean`, `generate`. Set correct `dependsOn` and `outputs`.
- [x] Create the strict TS base (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`).
- [x] Create ESLint flat-config presets, including the boundary rules from doc 02 §3. Verified with a throwaway package: violations are caught and the composition root is exempt.
- [x] Set up Prettier with the Tailwind plugin, and Husky + lint-staged + commitlint (conventional commits).
- [x] `git init`, then make the first commit (done on branch `feat/frontend`).

**Done when**

- [x] `pnpm install && pnpm lint && pnpm typecheck` succeed on the empty workspace.
- [x] The reserved folders contain READMEs explaining their future purpose.

**Pinned versions (B01):** TypeScript 6.0.3 (typescript-eslint supports < 6.1), ESLint 9.39 (eslint-plugin-react does not support ESLint 10 yet), pnpm 10.34.9, Turborepo 2.11, Vitest 5.1, Prettier 3.10. Every version lives in the `catalog:` of `pnpm-workspace.yaml`.

**Conventions set here:**

- Internal packages are **just-in-time TypeScript** (`exports` points at `src/index.ts`, no build step); the consumer's bundler compiles them.
- TS 6 defaults `types` to `[]`. A package that needs Node or other globals must list them in its tsconfig `types`.
- Git hooks call `./node_modules/.bin/*` directly, so they work even where the `pnpm` shim does not.

---

## B02 — Design tokens + theming · M

**Goal:** a single source of truth for colors, spacing, radii, shadows and type, in light and dark.
**Depends on:** B01.

**Create**

```
packages/ui-tokens/src/{colors.ts, typography.ts, spacing.ts, radius.ts, shadows.ts, motion.ts, z-index.ts, index.ts}
packages/ui-tokens/scripts/build-css.ts → dist/tokens.css
packages/ui-tokens/src/__tests__/contrast.test.ts
```

**Tasks**

- [x] Encode every value from doc 09: three brand families plus neutrals, destructive, chart series, and the `-strong` text tokens.
- [x] Write a build script that emits `:root { … }` and `.dark { … }` CSS variables.
- [x] Write a contrast test that fails the build if any documented text pair drops below 4.5:1.
- [x] Export a typed JS object for future React Native use.

**Done when**

- [x] `dist/tokens.css` is generated, and the contrast test passes.

**Notes (deviations)**

- Doc 09 leaves three text tokens open, so three were added, and each one is covered by the contrast test: `--secondary-foreground` and `--tertiary-foreground` (#101522 in both themes, because white on teal or amber fails), and `--destructive-strong` (light #B91C1C, dark #F87171), because #DC2626 on `--destructive-soft` is only 3.95:1. The danger badge uses it.
- Dark shadows are not specified in doc 09. They use weak black shadows (`rgb(0 0 0 / .2–.32)`), and elevation in dark mode still comes from the surface step.
- `dist/tokens.css` is committed (re-included by `packages/ui-tokens/.gitignore`) and rebuilt by turbo `generate`. The JS object is the JIT `src/index.ts` export (`tokens`), not a `dist/index.js` build.

---

## B03 — UI component library (`@hrms/ui-web`) · L

**Goal:** themed design-system primitives used by every screen.
**Depends on:** B02.

**Create** `packages/ui-web/src/components/`, containing:

- **Actions and form controls:** Button, IconButton, Input, Textarea, Select, Combobox, Checkbox, Switch, RadioGroup, DatePicker, DateRangePicker, Form (RHF bindings)
- **Data display:** Badge, StatusBadge, Avatar, Card, Table primitives, Tabs, Skeleton, Progress, Pagination
- **Overlays and feedback:** Dialog, AlertDialog, Sheet, Popover, Tooltip, DropdownMenu, Toast (sonner)
- **Layout:** Separator, ScrollArea, Breadcrumb, Command

Also create `packages/ui-web/src/lib/cn.ts` and `packages/ui-web/src/styles/base.css` (Tailwind v4 `@theme` mapped to the token variables).

**Tasks**

- [x] Initialize shadcn/ui inside the package, then replace every color with semantic token classes (`bg-primary`, `text-muted-foreground`, …).
- [x] Define the variants:
  - Button: `primary | outline | ghost | destructive | link`
  - Badge: `neutral | primary | success | warning | danger`, mapped to soft and strong tokens
- [x] `StatusBadge` maps domain statuses (PENDING, APPROVED, …) to variant + icon + label.
- [x] Add a lint rule that bans raw hex colors and Tailwind palette classes in this package.

**Done when**

- [x] Every component renders correctly in light and dark on a showcase page (built in B04). _(Verified on `/_dev/design-system` in both themes; a unit test fails if a ui-web export is missing from the gallery.)_

**Notes (deviations)**

- The shadcn CLI needs an app, so the components were written by hand in the shadcn style (unified `radix-ui`, cva, `cn()`). Tailwind's default palette is removed from the theme (`--color-*: initial`), so palette classes produce no CSS at all.
- The stylesheet is `src/styles/theme.css`, not `base.css`. It is exported as `@hrms/ui-web/styles.css` and already includes `tailwindcss`, `tw-animate-css` and the token CSS.
- Extra variants: Button `secondary-outline` and sizes `sm | md | lg | icon` (`lg` = 40px); Badge `muted`. The Badge prop is `tone`.
- `StatusBadge` is generic (`tone` + `label` + optional `icon`). The mapping from domain statuses to tone/icon/label belongs to the feature layer, because `ui-web` must not import `@hrms/domain`.
- Portalled floating content (Popover, Select, DropdownMenu, Tooltip, Combobox) uses the `--z-modal` layer, not `--z-dropdown`, so that it stacks above an open dialog.
- Inputs use `bg-surface` rather than `--elevated`, because muted placeholder text on `--elevated` fails AA in light. Tabs use the underline style for the same reason.
- "Done when" was ticked with the B04 shell wiring (showcase page).
- Fixed after merge: the DateRangePicker range label had a mis-encoded en dash. It is now written as the `–` escape.

---

## B04 — Web app skeleton + app shell · M

**Goal:** Next.js app with providers, layouts, a role-aware navigation config and the design-system showcase.
**Depends on:** B03.

**Create:** the `apps/web` tree from doc 02 §4. Pages are placeholders for now. Also create `shell/*`, `providers/*`, `config/env.ts` and `app/(workspace)/_dev/design-system/page.tsx`.

**Tasks**

> **Status:** done. The skeleton landed first; the ui-web styles, the AppShell and the design-system gallery were wired after the B02/B03 merge.

- [x] Next.js App Router + TypeScript + Tailwind v4. Import `@hrms/ui-web` styles and `@hrms/ui-tokens` CSS.
  - [x] Next.js 16 App Router + TypeScript (strict, typed routes) + Tailwind v4 via `@tailwindcss/postcss`; fonts via `next/font`.
  - [x] Import `@hrms/ui-web/styles.css` (it brings the token CSS); `@source` covers `apps/web/src`.
- [x] Theme provider (`next-themes`: light, dark and system, persisted, no flash).
- [x] `config/env.ts`: Zod-parse `NEXT_PUBLIC_DATA_MODES`, `NEXT_PUBLIC_DEFAULT_MODE`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_API_PROFILE` and `NEXT_PUBLIC_DEMO_LATENCY_MS`.
- [x] AppShell:
  - collapsible sidebar, which becomes a sheet on mobile
  - topbar with theme toggle and user menu placeholder
  - breadcrumbs
- [x] `shell/navigation.ts`: nav items, each with a `requiredPermission`. Filtering is wired in B09.
- [x] `not-found`, `error`, `global-error` pages (plus `/forbidden` for 403 and a workspace `loading`).

**Done when**

- [x] `pnpm dev` shows the shell with every nav route reachable (placeholder content).
- [x] The design-system page shows all components, and theme switching persists across reloads.

**Notes (deviations)**

- Navigation is unfiltered (`canSee = () => true`, `TODO(B09)`). The data mode comes from `env.defaultMode` and the user menu shows a placeholder user (`TODO(B09)`/`TODO(B10)`). The session actions (switch mode, reset demo data, log out) are disabled.
- `ModeBadge` and `DemoModeBanner` were built here as presentational components that take a `mode` prop. B10 only wires them to the session.
- `ThemeToggle` has two variants: a segmented control on the public pages and a dropdown menu in the topbar. The user menu also has a theme submenu.
- Extra shell files: `CommandPalette.tsx` (⌘K / Ctrl+K over the nav destinations), `BrandMark.tsx`, `sidebar-state.ts` (collapsed state persisted as `hrms.sidebar.collapsed`), and `breadcrumb-trail.ts` / `breadcrumb-context.tsx` (`useBreadcrumbLabel`).
- The gallery lives in `features/design-system/`, so the route file stays thin.
- The notifications bell is a link to `/notifications`. The unread badge is `TODO(B25)`.

---

## B05 — Domain package (`@hrms/domain`) · L

**Goal:** frontend-owned models and pure business rules, shared by the mock adapter, UI previews and mobile.
**Depends on:** B01.

**Create:** the `packages/domain/src` tree from doc 02 §6.

**Tasks**

- [x] Branded IDs (`EmployeeId`, `DepartmentId`, …), plus `IsoDate` (`YYYY-MM-DD`) and `IsoInstant` string types.
- [x] Models for every entity in doc 04, as **UI-facing** types: `EmployeeSummary` vs `Employee`, `LeaveRequest` with `approvalSteps`, `AttendanceDay`, `LeaveBalance` with a derived `available`.
- [x] Enums: Role, EmploymentStatus, EmploymentType, AttendanceStatus, LeaveStatus, LeaveSession, ApprovalStepStatus, NotificationType, AuditAction.
- [x] `permissions/`: the permission list and role → permission matrix from doc 07, plus `can(user, permission)`.
- [x] `rules/leave/count-leave-days.ts`: full and half days, excluding weekends and holidays per policy.
- [x] `rules/leave/overlap.ts`: half-day slot model (doc 04 §3).
- [x] `rules/leave/balance.ts`: available, reserve, release, deduct and restore, as pure functions returning new values plus ledger entries.
- [x] `rules/leave/workflow.ts`: state machine with `submit`, `approveStep`, `reject` and `cancel`, and no self-approval.
- [x] `rules/attendance/`: derive `workDate` from an instant and a time zone, and `evaluateDay` (late, early, worked minutes, missing check-out).
- [x] Table-driven unit tests for every rule. Include half-day edge cases, a holiday inside a range, and DST and midnight cases.

**Done when**

- [x] `pnpm --filter @hrms/domain test` passes with at least 95% coverage on `rules/`.

**Notes (deviations)**

- `IsoDate`, `IsoInstant`, `IsoMonth`, `LocalTime` and `TimeZone` are plain `string` aliases. Only entity IDs are branded, with `asXId()` casts.
- Date and time-zone helpers live in `@hrms/shared-utils`, which domain depends on.
- Workflow: each actor makes one decision per request, so an admin who overrides step 1 cannot also approve step 2. If every step would be skipped, an `ORG_ADMIN` step is appended. Minimum notice is enforced only when `minNoticeDays > 0`.
- `CompanySettings` adds `weekStartsOn` and a derived `workweek`. The models also include the dashboard and report row types.
- The `test` script runs with coverage. Thresholds are 95% on `src/rules/**`; current coverage is 100% of statements and 98.6% of branches.

---

## B06 — Data-access ports (`@hrms/data-access`) · M

**Goal:** the contract between UI and any data source.
**Depends on:** B05.

**Create:** the `packages/data-access/src` tree from doc 02 §6.

**Tasks**

- [x] Define every service interface from doc 11 §4. The method list must cover every page in doc 08. Use the endpoint catalogue in doc 05 §3 as the checklist.
- [x] Add `AppError` (`kind`, `code`, `message`, `fieldErrors`, `correlationId`) and the error-code constants (same codes as doc 05).
- [x] Add `Page<T>`, `ListQuery` (`page`, `size`, `sort`, `filters`) and `CursorPage<T>`.
- [x] Add the `StorageDriver` interface (`get`, `set`, `remove`; async).
- [x] Add `createServices({ mode, config, storage })`, which uses async loaders and dynamic `import()` per mode.
- [x] Start the `testing/conformance/` kit with a `defineConformanceSuite(name, makeServices)` helper. Suites per service are added as features land.

**Done when**

- [x] The package compiles with zero implementation code, and `createServices` throws a clear error for an unregistered mode.

**Notes (deviations)**

- Adapters are injected via `loaders: { demo?: () => import(...), live?: ... }` instead of hard-coded `import()`s, so data-access does not depend on any adapter. A mode missing from `config.dataModes`, or with no loader, throws `AppError('server', 'MODE_NOT_AVAILABLE')`.
- Input conventions:
  - Optional data fields are required `T | null`.
  - Query and filter objects use `?:`.
  - Every update carries `version`.
  - Filters are typed fields on each `*ListQuery` rather than a generic `filters` bag.
- `holidays.list` and `schedules.list` return arrays, not pages. `attendance.team` and `attendance.organization` return an `AttendanceBoard` (a page plus the date and counts).
- Extra methods beyond doc 05:
  - `employees`: `listAll`, `activate`
  - `attendance`: `employeeHistory`
  - `leave`: `employeeRequests`, `balanceLedger`, `adjustBalance`
  - `approvals`: `pendingCount`, `context`
  - `holidays`: `range`, `get`
  - `schedules`: `assignments`
  - `audit`: `get`
  - `settings`: `getApprovalPolicy`
  - `corrections`: `cancel`
- `system.getDataMode()` is synchronous.
- `ERROR_CODES` adds the domain codes and the mode and transport codes: `NETWORK_ERROR`, `TIMEOUT`, `NOT_IMPLEMENTED_IN_DEMO`, `MODE_NOT_AVAILABLE`, and others.
- The `vitest` peer dependency is optional. Only `@hrms/data-access/testing` needs it.

---

## B07 — Mock data generator + personas (`@hrms/mock-data`) · L

**Goal:** a realistic, deterministic, today-relative demo dataset.
**Depends on:** B05.

**Create:** the `packages/mock-data/src` tree from doc 02 §6.

**Tasks**

- [x] Seeded PRNG (`random.ts`). No `Math.random` anywhere.
- [x] `generateDemoDataset({ seed, today, timeZone })` returns the full collection set in doc 11 §5.3.
- [x] `personas.ts` defines three personas:
  - Admin (HR head)
  - Manager (Engineering lead, 6 reports)
  - Staff (reports to the Manager)

  Each persona gets an id, display name, role and a short description for the login cards.

- [x] Attendance is generated with the `domain` rules, so the stored late, early and missing flags are consistent.
- [x] Leave balances are derived from approved and pending requests through the `domain` balance rules, so the ledger and the totals agree.
- [x] Include pending requests at **both** approval steps, so both the Manager and Admin personas have work in their queues.
- [x] `factories/` for tests.
- [x] Tests:
  - the same seed gives the same dataset
  - balances reconcile with the requests
  - no overlapping active leave
  - no attendance on holidays or weekends unless intended

**Done when**

- [x] A snapshot of summary counts is stable, and the invariant tests pass.

**Notes (deviations)**

- Counts for seed 42 on 2026-12-05:
  - 48 employees (42 active, 3 on notice, 3 inactive) and 48 users (inactive people keep a `DISABLED` account so history resolves)
  - 61 leave requests: 36 approved, 17 pending (8 at the manager step, 9 at the admin step), 4 rejected, 4 cancelled
  - 192 balances and 326 ledger rows
  - 2,810 attendance records, 10 corrections, 318 notifications (~15–18 per persona) and 255 audit entries
- `random.ts` wraps `createRng` from shared-utils with named streams (`streamFor(seed, label)`), so each module draws independently.
- Speed: the shared-utils zone helpers build an `Intl.DateTimeFormat` on every call (~0.1 ms), and `evaluateDay` costs ~0.3 ms. Calling them for every record would take over a second.
  - The generator converts local times with its own cached-formatter clock (`seed/context.ts`).
  - It memoizes `evaluateDay` per (schedule, punch-pool entry, leave portion, uniform-offset day). Every stored evaluation is a real `evaluateDay` result.
  - The invariant tests re-run `evaluateDay` and `workDateFor` on every record and compare the clock with `zonedDateTimeToInstant`.
  - Generation takes ~170–200 ms in Node.
  - A follow-up worth doing: cache `isValidTimeZone` / formatters in shared-utils, which would also speed up the mock adapter.
- Weekends and holidays get **no** attendance record. Absences and full-day leave get a `SYSTEM` record (`ABSENT` / `ON_LEAVE`) without punches.
- Today:
  - Sam is checked in (even when today is a weekend).
  - About half of the others are checked in on a working day.
  - Jordan has no record.
  - Instants assume the user opens the demo after ~09:30 local.
- Past approved leave is full-day only, so no `HALF_DAY` + late-mark oddities. Half-day requests are future-only.
- Persona emails changed from `@lumenworks.example` to `@lumenworks.demo` to match the work-email domain.
- Three admins: Alex Morgan, Taylor Brooks (HR Business Partner) and the CEO Elena Vasquez. Two are not enough: when Alex approves Taylor's request as her manager, a different admin must take the admin step.
- The `People/HR` department is named "Human Resources" (code `HR`) to match the persona card.
- Leave balances open lazily for any leave year a request falls in, with prorated grants for mid-year joiners. Requests never span two leave years.
- Extra exports:
  - `summarizeDataset`
  - `resetFactorySequence`
  - `buildDemoDataset(options, roster)` (internal; it powers `buildDataset`)
- Audit volume is 255, somewhat above the "~200" target, because every leave transition and every employee creation is logged.

---

## B08 — Mock adapter engine (`@hrms/adapter-mock`) · L

**Goal:** a fake backend that enforces the same rules and permissions as the real one.
**Depends on:** B06, B07.

**Create:** the `packages/adapter-mock/src` tree from doc 02 §6.

**Tasks**

- [x] `db/mock-db.ts`: typed collections with `findById`, `query` and `transaction(fn)`. A transaction snapshots state and rolls back on throw.
- [x] `db/persistence.ts`: load and save through `StorageDriver`, using key `hrms.demo.db.v{schemaVersion}`. Re-seed when the data is missing or the version differs.
- [x] `engine/actor.ts`: the current demo actor, set by `auth.loginAsPersona`.
- [x] `engine/guard.ts`: `requirePermission(actor, perm)` throws `AppError(forbidden)`. `requireVisible(...)` throws `not_found` for resources outside the actor's scope.
- [x] `engine/latency.ts` and `engine/faults.ts`: configurable delay, and failure injection with `?demoFault=`.
- [x] `engine/query.ts` and `engine/paginate.ts`: generic filter, sort and paginate helpers that match the `ListQuery` semantics.
- [x] Implement the first services:
  - `auth`: `listPersonas`, `loginAsPersona`, `logout`, `getSession`
  - `me`: `get`
  - `system`: `resetDemoData`
- [x] Every other service starts as a stub that throws `AppError('server', 'NOT_IMPLEMENTED_IN_DEMO')`. Each stub is filled in its feature batch.
- [x] Run the conformance suite for `auth`/`me` against the mock adapter.

**Done when**

- [x] A Vitest test can log in as each persona and get the correct `me.permissions`.
- [x] Reset restores the seed state.

**Notes (deviations)**

- The seed is injected (`seed: () => DemoDataset`). The default calls `generateDemoDataset({ seed: 42, today, timeZone: 'Asia/Kolkata' })`. Tests use the hand-written fixture in `src/testing/fixture.ts`, exposed as `@hrms/adapter-mock/testing` together with `createTestMockAdapter()`.
- There is no `paginate.ts`. `engine/query.ts` (`listItems`, `eq`, `oneOf`, `matchesSearch`, `cursorPaginate`) builds on the data-access `paginate`.
- Every method is wrapped in `withEngine` automatically by a Proxy in `create-mock-services.ts`. The wrapper handles faults, latency, DomainError → AppError with a correlation id, and a flush when the DB is dirty. `system.getDataMode` stays synchronous.
- Stub services list every method explicitly (`todo('method')` from `services/not-implemented.ts`), so each feature edits only its own `*.mock.ts`.
- `notify` takes `link` (the `Notification` model's field) instead of `payload`.
- Login also writes a `sessions` row, `lastLoginAt` and a `LOGIN` audit entry. Logout revokes the session row. Reset adds a `DEMO_DATA_RESET` audit entry.
- `MockAdapterHandle` comes from `createMockAdapter()` or `getMockAdapterHandle(services)`, so the web app can call `setFault(parseDemoFault(param))`.
- The paging conformance suite runs against the engine's `listItems` over the DB, because no list service exists yet. In B13, switch it to `employees.list`.

---

## B09 — App-core (`@hrms/app-core`) · M

**Goal:** the shared, platform-neutral React layer: session, mode, services and query.
**Depends on:** B06.

**Create:** the `packages/app-core/src` tree from doc 02 §5.

**Tasks**

- [x] `session/`: a small store (Zustand) holding `{ mode, user, status }`, plus `useSession`, `useCurrentUser` and `useDataMode`.
- [x] `services/`: `ServicesProvider` receives a `createServicesForMode` function from the app (dependency injection). `useServices()`.
- [x] `query/`: `createQueryClient()`, with retry rules (never retry 4xx) and global `AppError` handling (`unauthenticated` → logout). Add a key factory that prefixes keys with the mode.
- [x] `permissions/`: `usePermission(perm)` and `<Can permission>`.
- [x] Mode switch action: logout, then `queryClient.clear()`, rebuild the services, and set the mode.
- [x] ~~Wire `apps/web/src/lib/services.ts` (composition root) and `providers/ServicesBridge.tsx`.~~ **Moved to B10** (the first task there), because it touches `apps/web`, which the shell agent was editing in parallel. Done in B10.

**Done when**

- [x] Unit tests cover the mode switch clearing cache and session, and `<Can>` rendering per persona.

**Notes (deviations)**

- The `apps/web` wiring (`lib/services.ts`, `providers/ServicesBridge.tsx`) is not done here: it is out of scope for this package agent. Wire it as `<QueryClientProvider client={createQueryClient()}><ServicesProvider createServicesForMode storage initialMode availableModes><ServicesGate>`.
- The lifecycle lives in a React-free `createAppController()`; `ServicesProvider` only hosts it. The session store is created per provider rather than as a module singleton. The provider reads its props once, on mount.
- `useServices()` throws outside the provider and while the services are building. Render data hooks inside `<ServicesGate>`. `useServicesState()` exposes `loading | ready | error` plus `retry`, so the login page can show "Server unavailable".
- A failed build for a mode keeps that mode with `status: 'error'`. It never falls back to demo.
- Login and logout also clear the query cache, so no data leaks between users. `expire()` (the global `unauthenticated` hook) signs out locally only.
- Helpers: `useAppQuery` / `useAppMutation` (mode-prefixed keys, AppError typing, prefix invalidation), `createFeatureKeys`, and the `NoVariables` / `NoResult` aliases.
- Extra `features/system` (`useResetDemoData`). Tests run in jsdom with `@testing-library/react` and the mock adapter as a dev dependency.

---

## B10 — Login with Demo/Live selection + guards · M

**Goal:** the complete entry experience.
**Depends on:** B04, B08, B09.

**Create:** `features/auth/components/*`, `shell/AuthGuard.tsx`, `shell/PermissionGuard.tsx`, `shell/DemoModeBanner.tsx` and `shell/ModeBadge.tsx`.

**Tasks**

- [x] **(Moved from B09) Wire the web app to app-core.**
  - `apps/web/src/lib/services.ts` is the composition root and the only file allowed to import adapters. It maps `demo` to a dynamic `import('@hrms/adapter-mock')` (`mockAdapterLoader`, latency from env) and `live` to a "not configured" error until Stage C.
  - `apps/web/src/lib/storage.ts` is a localStorage `StorageDriver`.
  - `providers/ServicesBridge.tsx`: `<QueryClientProvider client={createQueryClient()}><ServicesProvider createServicesForMode storage initialMode availableModes><ServicesGate>…`. Replace the local QueryProvider/query client and resolve the `TODO(B09)` markers (`RootProviders`, `AppShell` `canSee` + mode, `ModeBadge`, `DemoModeBanner`, the `DataMode` type in `env.ts`, the `Permission` type in `navigation.ts`).
  - Read `?demoFault=` with `parseDemoFault` and call `getMockAdapterHandle(services)?.setFault(...)`.
  - See `packages/app-core/README.md`.
- [x] `LoginScreen` has a segmented **ModeSelector**: `Demo | Live`. Only the modes allowed by `NEXT_PUBLIC_DATA_MODES` are shown, and the default comes from config or the last choice.
- [x] **Demo**: `DemoPersonaPicker` shows three cards (role, name, what you can try). Clicking a card logs in. Include a small "Data stays in your browser" note.
- [x] **Live**: `LiveLoginForm` (workspace, email, password) with Zod validation. Until Stage C it shows "Live backend not configured" when no API URL is set.
- [x] `AuthGuard` redirects anonymous users to `/login?next=…`. `PermissionGuard` sends users to `/403`.
- [x] Filter the sidebar by permissions.
- [x] Add the demo banner and the mode badge in the topbar.
- [x] User menu: profile, theme, "Switch mode", "Reset demo data" (demo only), and logout.

**Done when**

- [x] Each persona sees a different sidebar.
- [x] Opening an admin URL as Staff shows a 403.
- [x] A reload keeps the demo session.
- [x] Switching mode returns to the login page with the cache cleared.

**Notes (deviations)**

- **Wiring:** `ServicesBridge` = `QueryClientProvider(createQueryClient())` → `ServicesProvider` (`initialMode = NEXT_PUBLIC_DEFAULT_MODE`, `availableModes = NEXT_PUBLIC_DATA_MODES`; app-core prefers the persisted `hrms.mode`) → `ServicesGate`. Every page first shows a spinner screen while the adapter chunk loads (the app is client-rendered behind the gate).
- **Failed service build:** public pages still render, and the login / forgot / reset pages explain it inline ("Live backend not configured yet — try Demo mode", or "Server unavailable" with "Try again"). Workspace pages show a full error screen with "Try again" and "Try demo mode".
- **Live mode:** the `live` loader always rejects with `LIVE_NOT_CONFIGURED` (the REST adapter is Stage C), whether or not `NEXT_PUBLIC_API_BASE_URL` is set. The live form still validates; a valid submit shows the same message.
- **`?demoFault=`:** applied through `applyDemoFault()` in `lib/services.ts` (dynamic import, so the bridge never imports the adapter), each time demo services are built.
- **403 in place:** `PermissionGuard` renders the shared `ForbiddenScreen` instead of redirecting to `/403`, so the URL stays and there is no flash of the page. `/forbidden` (and `/403`) render the same screen. Rules: `requiredPermissionForPath()` in `shell/navigation.ts` = every nav item's `requiredPermission` for its href and sub-paths, plus `/employees/new` (`employee:create`) and `/employees/*/edit` (`employee:update`). The most specific rule wins.
- **Redirects:** `?next=` is accepted only as a same-origin relative path that is not a public page (`safeNextPath` in `lib/routes.ts`). A user-initiated log out / switch mode goes to plain `/login` (no `next`); an expired session keeps `next`.
- **Switch mode** goes to the other enabled mode (`switchMode`: logout → cache clear → rebuild → login page). With a single enabled mode (the default `demo` build) it signs out and returns to the login page.
- **Password reset:** added `useForgotPassword` / `useResetPassword` to app-core (`features/auth`). They work while services failed to build (they reject with the build error). In demo mode the pages explain that reset isn't available, and the adapter answers `NOT_SUPPORTED_IN_MODE`.
- **Tests:** component tests use the real app-core providers through `src/test/services-harness.tsx` and `next/navigation` through `src/test/next-navigation-mock.ts`. `apps/web/eslint.config.mjs` lets `**/*.test.tsx` import `@hrms/adapter-mock/testing` only (the rest of the data-layer rule still applies).
- `shared/components/AuthPlaceholder.tsx` is no longer used; it was left in place because `shared/` belongs to B11.
