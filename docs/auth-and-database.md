# Sign-in cookie and database migrations

## Sign-in

Two modes, chosen by the frontend build:

| | Classic (default) | Cookie (`NEXT_PUBLIC_AUTH_MODE=cookie`) |
|---|---|---|
| Login token | in `localStorage`/`sessionStorage`, sent as `Authorization: Bearer` | in an `httpOnly` cookie; scripts cannot read it |
| Stolen by an XSS bug | yes | no |
| Needs | nothing | site and API on one origin (see below) |

In cookie mode the code still asks `getAccessToken()` whether someone is signed in; it gets a placeholder that
`lib/apiFetch.ts` removes from the request, and the cookie authenticates. People signed in by the older version are
moved over on their next visit (`POST /api/auth/session`), then the stored token is deleted.

### Why the API must share the site's origin

Browsers refuse to send a cookie to another domain in many cases (Safari by default, Chrome when third-party cookies are
blocked). So the site forwards `/api/*` to the API itself: set `NEXT_PUBLIC_API_PROXY=true` and
`API_PROXY_TARGET=<api address>` at build time. The cookie is then first-party and `SameSite=Lax` is enough.
Check the forwarding handles your largest request (recorded audio, up to ~50 MB) and a sleeping API (up to a minute
to wake) on your host before relying on it.

### Turning it on in production

1. Backend: set `FRONTEND_URL` (and `ALLOWED_ORIGINS` for any other site address). Without it the server accepts every
   origin and warns at start.
2. Frontend build: `NEXT_PUBLIC_AUTH_MODE=cookie`, `NEXT_PUBLIC_API_PROXY=true`, `API_PROXY_TARGET=...`.
3. Google sign-in: the callback sets the cookie, so it must run on the site's origin. Set the backend's
   `GOOGLE_CALLBACK_URL` to `https://<site>/api/auth/google/callback` and add that address in the Google console.
4. Admin video upload reads the cookie in the site's own route, so it works in this setup too.
5. After everyone has moved over, set `AUTH_COOKIE_ONLY=true` on the backend (tokens leave response bodies and redirects).

If the API stays on another domain without forwarding, use `COOKIE_SAMESITE=none` instead, accepting that Safari and
browsers that block third-party cookies will not stay signed in.

### Protection added with it

* Changes made with only the cookie must come from an allowed origin (`Origin`, else `Referer`), otherwise 403.
* CORS no longer reflects any origin when `FRONTEND_URL`/`ALLOWED_ORIGINS` is set.
* Sign-in, register and password routes: 10 tries a minute per address; everything else 300.

### Browser test

`frontend/playwright.auth.config.ts` runs `e2e/cookie-auth.spec.ts` in a real browser: sign-in, reload, no token in
storage, no `Authorization` header sent, sign-out, moving over an older sign-in. The file header says how to start it
(`E2E_PROXY=1` for the forwarding setup).

## Database migrations

`synchronize` (tables follow the entities on every start) is still the default, so nothing changes until you decide.
A baseline migration (`src/migrations/*-Baseline.ts`) describes today's schema; on a database that already has the
tables it only records itself.

Moving to migrations:

1. Deploy as is (migrations run at start, the baseline records itself).
2. Set `DB_SYNCHRONIZE=false` on the host.
3. From then on, after changing an entity: `npm run migration:generate -- src/migrations/<Name>`, review the SQL,
   commit it. The server applies it at the next start (`migrationsRun`). CI fails if you forget.

Other commands: `npm run migration:run`, `migration:revert`, `migration:show`.

Entities are listed once, in `src/database/entities.ts`; add a new entity there.
