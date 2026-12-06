# 10 — Development Roadmap

> Superseded by the batch plan in **[docs/implementation/](../implementation/README.md)**. That plan is frontend-first, uses demo/live modes and is backend-agnostic. This page keeps only the stage overview and the local prerequisites.

| Stage                       | Batches | Outcome                                                                                       |
| --------------------------- | ------- | --------------------------------------------------------------------------------------------- |
| 0 — Architecture            | —       | Docs 01–11 + ADR index                                                                        |
| A — Frontend foundation     | B01–B10 | Monorepo, tokens, UI kit, shell, domain, ports, mock data, mock adapter, login with Demo/Live |
| B — Frontend features       | B11–B28 | Every HRMS feature fully working in demo mode, tested                                         |
| C — Contract + live adapter | B29–B30 | OpenAPI contract, REST adapter passing the same conformance suite                             |
| D — Backend                 | B31–B39 | Any-language backend implementing the contract; web runs in Live mode                         |
| E — Delivery                | B40–B42 | CI/CD, deployment, docs                                                                       |
| Future                      | M*, X*  | Mobile app, MCP server, AI                                                                    |

## Local prerequisites (checked 2026-12-05)

| Tool                 | Status                                                                                                                                              | Needed for  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Node 24.x            | OK                                                                                                                                                  | Stages A–C  |
| pnpm                 | Fixed: the nvm `pnpm.exe` proxy is broken, so a PowerShell profile function routes `pnpm` through corepack. The version is pinned in `package.json` | B01 onwards |
| Docker 28.1          | OK                                                                                                                                                  | Stage D     |
| Java 17 / Maven 3.10 | Upgrade Java to 21 only if you choose the Java backend                                                                                              | Stage D     |
