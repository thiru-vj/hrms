# Stage C — API Contract and Live Adapter (B29–B30)

By now the port interfaces have been shaped by real screens. Stage C freezes them into a **backend-agnostic OpenAPI contract** and builds the live adapter. Any backend (Java, Node, Python) is then built to that contract.

---

## B29 — OpenAPI contract + codegen · L

**Depends on:** B28

**Create**

```
packages/api-contracts/
├─ openapi/
│  ├─ hrms.v1.yaml                  root: info, servers, security, tags, $refs
│  ├─ paths/{auth,me,employees,departments,designations,holidays,schedules,
│  │         attendance,corrections,leave,approvals,dashboards,reports,
│  │         notifications,audit,settings}.yaml
│  ├─ schemas/{common,problem,pagination,…}.yaml
│  └─ examples/                     request/response examples (reuse mock-data output)
├─ src/generated/schema.d.ts        openapi-typescript output (committed or built)
├─ redocly.yaml                     lint rules
└─ package.json                     scripts: lint, bundle, generate, diff
```

**Tasks**

- [ ] Translate every port method into an operation, following doc 05:
  - paths, Problem Details errors, pagination shape
  - `version` for optimistic locking, `Idempotency-Key` headers
- [ ] Every error code used by the mock adapter appears in the contract's `code` enum.
- [ ] Generate examples from `@hrms/mock-data` so the docs show realistic payloads.
- [ ] Add the scripts:
  - `lint`: Redocly
  - `bundle`: single-file `dist/hrms.v1.yaml`, consumed by non-Node backends
  - `generate`: TypeScript types
  - `diff`: oasdiff against `main` to flag breaking changes
- [ ] Write `backends/README.md`: the conformance rules any backend must follow (contract, auth flow, error format, tenancy, time handling).

**Done when**

- [ ] The spec lints clean, and the bundled file renders in Swagger UI / Redoc.
- [ ] Every port method maps to exactly one operation. Keep a mapping table in `docs/api/`.

---

## B30 — REST adapter + conformance · L

**Depends on:** B29

**Create:** the `packages/adapter-rest/src` tree from doc 02 §6.

**Tasks**

- [ ] `http-client.ts` on `openapi-fetch`, providing:
  - base URL + profile `basePath`
  - bearer token and correlation-ID headers
  - timeout + `AbortSignal`
  - JSON and Blob (CSV) responses
- [ ] `token-manager.ts`: access token in memory only.
  - `refresh.ts`: single-flight refresh on 401, then retry once; refresh failure ends the session.
  - Coordinate multiple tabs with `BroadcastChannel`.
- [ ] `csrf.ts`: fetch and attach `X-XSRF-TOKEN` for cookie endpoints (cookie-refresh profile).
- [ ] `errors.ts`: Problem Details → `AppError`; network failure → `AppError('network')`.
- [ ] `profiles/standard.ts`, plus the profile mechanism (pagination, casing, error and auth mappers).
- [ ] `mappers/*`: DTO ⇄ domain model for every resource.
- [ ] `services/*.rest.ts`: every port method.
- [ ] Testing:
  - **MSW** handlers built from the OpenAPI examples
  - run the **same conformance suite** used for the mock adapter against the REST adapter backed by MSW
- [ ] Enable `live` in `NEXT_PUBLIC_DATA_MODES`. The login page's Live option now calls `auth.login`. When the backend is unreachable it shows "Server unavailable — try Demo mode".

**Done when**

- [ ] The conformance suite passes for **both** adapters.
- [ ] The web app in Live mode against MSW in the browser (dev only) behaves like Demo mode.
- [ ] No UI file changed in this batch (proof of the architecture).
