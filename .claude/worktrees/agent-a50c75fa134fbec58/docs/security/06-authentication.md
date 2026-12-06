# 06 — Authentication Design

## 1. Token model

| Token         | Format                                                                                                                                               | Lifetime                                    | Where it lives (web)                                                    | Where it lives (mobile, future)    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------- |
| Access token  | JWT signed with **ES256** (asymmetric; public keys exposed at `/.well-known/jwks.json` so future resource servers such as the MCP server can verify) | 15 min                                      | **JS memory only** (never `localStorage`)                               | Memory                             |
| Refresh token | Opaque 256-bit random value; only its **SHA-256 hash** is stored                                                                                     | 7 days sliding, 30 days absolute per family | `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` cookie `hrms_rt` | Expo SecureStore, sent in the body |
| CSRF token    | Random value (double-submit)                                                                                                                         | Session                                     | Readable cookie `XSRF-TOKEN` + header `X-XSRF-TOKEN`                    | Not needed                         |

Access token claims: `sub` (user id), `org`, `emp` (employee id), `roles`, `perms` (scoped permissions), `sst` (security stamp), `cid` (client id: `hrms-web`, `hrms-mobile`, …), `chn` (channel), `jti`, `iat`, `exp`, `iss`, `aud`.

## 2. Flows

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (Next.js)
    participant A as API
    participant DB as PostgreSQL
    participant R as Redis

    B->>A: GET /auth/csrf
    A-->>B: Set-Cookie XSRF-TOKEN
    B->>A: POST /auth/login {organization, email, password} + X-XSRF-TOKEN
    A->>R: rate-limit check (IP + account)
    A->>DB: load account by (org slug, email), verify Argon2id
    A->>DB: insert refresh_token (new family)
    A-->>B: 200 {accessToken, expiresIn, user} + Set-Cookie hrms_rt (HttpOnly)
    Note over B: access token kept in memory
    B->>A: GET /api/v1/... Authorization: Bearer <jwt>
    A->>R: check security stamp (cached) + jti denylist
    A-->>B: 200
    B->>A: POST /auth/refresh (cookie) + X-XSRF-TOKEN
    A->>DB: find token by hash, FOR UPDATE
    alt valid and not used
        A->>DB: revoke old, insert new (same family, replaced_by)
        A-->>B: new access token + rotated cookie
    else token already rotated (reuse detected)
        A->>DB: revoke whole family
        A-->>B: 401 SESSION_REVOKED
    end
```

- **Rotation with reuse detection.** Every refresh issues a new refresh token and revokes the old one. If a revoked token comes back, it was stolen: the whole family (session) is revoked. A short grace window (about 10 s) tolerates two tabs refreshing in parallel. The web client also coordinates tabs with `BroadcastChannel` and a single-flight lock.
- **Page reload.** The SPA calls `/auth/refresh` on boot to obtain an access token. A non-sensitive `hrms_session=1` cookie (no token material) lets Next.js middleware redirect anonymous users to `/login` without a round trip. It is a UX hint only; authorization always happens in the API.
- **Logout.** This revokes the refresh family, adds the access token `jti` to the Redis denylist until it expires, and clears the cookies.
- **Session management.** `GET /me/sessions` lists families (device, IP, last used), and `DELETE /me/sessions/{id}` revokes one. Admins can revoke all sessions of a user.
- **Immediate invalidation.** Password change or reset, account disable and role change rotate `user_accounts.security_stamp`. Every request compares the token's `sst` with the cached stamp (Redis, falling back to the DB), so old tokens die within seconds rather than at expiry.

## 3. Deployment topology and CSRF

- In production the web app and API are **same-site** (`app.example.com` and `api.example.com`), or the API is reverse-proxied under the web origin (`/api`). In local dev, Next.js rewrites `/api/*` to `localhost:8080`. Either way `SameSite=Strict` cookies work.
- The CSRF double-submit token is required on **cookie-authenticated endpoints** (`/auth/login`, `/auth/refresh`, `/auth/logout`). Bearer-authenticated endpoints do not read cookies for authentication, so they are not CSRF-exposed. They still get strict CORS (an allow-list of origins, credentials only for the web origin).

## 4. Passwords and account protection

| Control        | Design                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hashing        | `DelegatingPasswordEncoder` with **Argon2id** as the default (m=19 MiB, t=2, p=1, OWASP baseline). The `{id}` prefix allows future upgrades with re-hash on login.             |
| Policy         | At least 12 characters, checked against a breached/common-password list. No composition rules (NIST 800-63B).                                                                  |
| Lockout        | 5 failed attempts trigger a 15-minute lock with backoff. The response stays generic (`Invalid credentials`) to prevent user enumeration.                                       |
| Rate limiting  | Bucket4j + Redis: login 10/min per IP and 5/min per account; forgot-password 3/hour per account; global per-user API 300/min. Exceeding a limit returns `429` + `Retry-After`. |
| Account status | `PENDING_ACTIVATION` (invite link sets the first password), `ACTIVE`, `LOCKED`, `DISABLED`. Only `ACTIVE` can log in or refresh.                                               |
| Timing         | A dummy hash is verified when the account is unknown, so response time does not reveal whether an account exists.                                                              |

## 5. Password reset

1. `POST /auth/password/forgot {email}` **always** returns 202.
2. If the account exists, the server creates a single-use 256-bit token. Only its hash is stored, with a 30-minute expiry, and any earlier outstanding tokens are invalidated.
3. `PasswordResetRequested` goes to the outbox with the token **encrypted** (AES-GCM). The notification consumer decrypts it, builds the link and sends the email. The token never appears in logs.
4. `POST /auth/password/reset {token, newPassword}` verifies the hash and expiry, sets the password, marks the token used, rotates the security stamp, revokes all sessions and writes an audit entry.

## 6. Secrets and logging

- Signing keys come from env / secret manager. The `kid` header supports key rotation, and the JWKS publishes both the current and the previous key.
- A Logback masking converter scrubs `password`, `token`, `authorization`, `cookie` and `refreshToken`. Request logging never logs bodies of `/auth/**`.
- The frontend holds no secrets. Only `NEXT_PUBLIC_API_BASE_URL`-style public config is exposed.
