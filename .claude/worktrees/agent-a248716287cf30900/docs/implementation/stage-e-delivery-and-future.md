# Stage E — Delivery (B40–B42) and Future Work

## B40 — CI/CD · M

- [ ] GitHub Actions jobs:
  - **frontend:** install (pnpm cache) → lint → typecheck → unit and component tests → build → Playwright (demo mode)
  - **contract:** Redocly lint → oasdiff breaking-change gate on PRs
  - **backend (per backend folder, path-filtered):** build → unit and integration tests (Testcontainers / docker services) → contract tests against the started backend
  - **security:** dependency audit, Trivy image scan, secret scan
- [ ] Turborepo remote cache (optional), and coverage reports as artifacts.

## B41 — Deployment + observability · M

- [ ] Web: Next.js standalone Docker image, or Vercel (demo-only deployment possible with `NEXT_PUBLIC_DATA_MODES=demo`).
- [ ] Backend: container image, environment-based config, secrets from a secret manager, migrations as a release step.
- [ ] Production `infrastructure/deployment/` manifests (compose-prod or k8s), TLS, CORS allow-list.
- [ ] Metrics, traces and structured logs. Health/readiness probes and basic dashboards.

## B42 — Documentation + portfolio polish · S

- [ ] Root README: screenshots (light and dark), a "try the demo" link, an architecture diagram, and how to run each mode.
- [ ] Finalize the ADRs, and document the API at `/api/docs`.
- [ ] A short demo script: a three-minute walkthrough per persona.

---

## Future stages (not scheduled)

### M — Mobile app (Expo)

- `apps/mobile` uses Expo Router. It reuses `app-core`, `domain`, `data-access`, both adapters, `mock-data`, `validation` and `ui-tokens`.
- New: `packages/ui-native`, an AsyncStorage `StorageDriver`, SecureStore for refresh tokens (`body-refresh` auth style).
- The same Demo/Live selection on the login screen.
- Suggested batches:
  - M01 shell + auth + mode
  - M02 attendance check-in
  - M03 leave apply + balances
  - M04 approvals
  - M05 notifications (push)

### X — MCP server and AI

- `integrations/mcp-server` (TypeScript) uses `@hrms/adapter-rest` with user-delegated tokens. It never touches the database (doc 01 §5, doc 05 §5).
- Tools are mapped one to one to existing port methods. Writes need user confirmation and are audited with `channel: MCP`.
- Suggested batches:
  - X01 read-only tools
  - X02 leave submit with preview + confirmation
  - X03 approvals with confirmation
  - X04 analytics prompts
