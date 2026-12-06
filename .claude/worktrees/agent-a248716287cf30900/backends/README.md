# backends/

Interchangeable server implementations of **one** API contract (`packages/api-contracts`, written in B29). The frontend talks to whichever backend `NEXT_PUBLIC_API_BASE_URL` points at, so no UI code changes when you switch.

| Folder            | Status                              | Build tool                                       |
| ----------------- | ----------------------------------- | ------------------------------------------------ |
| `java-spring/`    | Planned reference backend (Stage D) | Maven (outside the pnpm workspace)               |
| `node-nest/`      | Optional                            | pnpm (joins the workspace via `backends/node-*`) |
| `python-fastapi/` | Optional                            | uv / Poetry (outside the pnpm workspace)         |

The full conformance rules are written in B29. In short, every backend must:

1. Implement the OpenAPI contract exactly (paths, shapes, status codes, RFC 9457 errors with stable `code`s).
2. Follow the auth flow in doc 06 and the authorization and tenancy rules in doc 07.
3. Store instants in UTC and derive business dates in the organization's or employee's time zone.
4. Pass `tooling/contract-tests` against its running instance.
