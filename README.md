# HRMS Platform

A modular, multi-tenant Human Resource Management System. It has a Next.js web app and works with any backend that implements one OpenAPI contract (Java, Node or Python). It is designed to add a mobile app and MCP/AI integrations later without architectural rewrites.

> **Status:** The frontend is feature-complete in Demo mode (B01–B27). Next: B28 hardening, then the API contract and live adapter. Implementation is **frontend-first** and runs in **Demo mode** (in-browser mock backend) until a live backend exists. Progress is tracked in **[docs/implementation](docs/implementation/README.md)**.

## Getting started

Requirements: Node 24+ and pnpm via corepack (`corepack enable`). The exact pnpm version is pinned in `package.json`.

```bash
pnpm install        # install + set up git hooks
pnpm check          # lint + typecheck + test (all packages) + format check
pnpm format         # format everything with Prettier
pnpm gen package    # scaffold a new shared package (interactive)
```

| Script                             | What it does                                            |
| ---------------------------------- | ------------------------------------------------------- |
| `pnpm dev` / `build`               | Run / build apps through Turborepo (apps arrive in B04) |
| `pnpm lint` / `typecheck` / `test` | Per-package tasks through Turborepo, cached             |
| `pnpm generate`                    | Code generation (design tokens, API types)              |

Commits follow [Conventional Commits](https://www.conventionalcommits.org) (`feat(leave): …`). Hooks format staged files and check the message.

The data mode is selected on the login page:

- **Demo:** realistic sample data, no server needed.
- **Live:** any backend (Java / Node / Python) that implements the OpenAPI contract.

## Architecture documents

| #   | Document                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------- |
| 01  | [Architecture overview](docs/architecture/01-architecture-overview.md)                                                 |
| 02  | [Monorepo structure and dependency rules](docs/architecture/02-monorepo-structure.md)                                  |
| 03  | [Backend module boundaries](docs/architecture/03-module-boundaries.md)                                                 |
| 04  | [Database design and ER diagram](docs/database/04-er-diagram.md)                                                       |
| 05  | [API contract strategy](docs/api/05-api-contract-strategy.md)                                                          |
| 06  | [Authentication design](docs/security/06-authentication.md)                                                            |
| 07  | [Authorization and multi-tenancy](docs/security/07-authorization-and-tenancy.md)                                       |
| 08  | [UI page breakdown](docs/architecture/08-ui-pages.md)                                                                  |
| 09  | [Design tokens](docs/architecture/09-design-tokens.md)                                                                 |
| 10  | [Development roadmap](docs/architecture/10-roadmap.md)                                                                 |
| 11  | [Frontend architecture: demo/live modes, adapters, backend portability](docs/architecture/11-frontend-architecture.md) |
| —   | [Architecture decision records](docs/decisions/README.md)                                                              |
| ▶   | **[Implementation flow: batches B01–B42](docs/implementation/README.md)**                                              |
| ⎇   | **[Development workflow: branches, merging, pushing, fixing mistakes](docs/development-workflow.md)**                  |

## Stack

Next.js · React · TypeScript · Tailwind CSS · shadcn/ui · TanStack Query/Table · React Hook Form · Zod · Recharts. Java 21 · Spring Boot · Spring Modulith · Spring Security · JPA/Hibernate · PostgreSQL · Redis · RabbitMQ · Flyway · OpenAPI · Testcontainers. pnpm · Turborepo · Maven · Docker.
