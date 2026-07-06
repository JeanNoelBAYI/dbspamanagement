# Solene Backend

Express + SQLite API for the [Solene spa operations platform](https://github.com/JeanNoelBAYI/spamanagement) frontend.

## Setup

```bash
npm install
cp .env.example .env   # then edit JWT_SECRET and FRONTEND_URL as needed
npm run dev
```

The server listens on `http://localhost:4000` by default. On first run it creates
`data/solene.sqlite3` and seeds it with the same demo dataset the frontend used to
generate in-memory (rooms, staff, services, clients, appointments, invoices, etc.).

## Authentication

There is no pre-created account — sign up from the frontend's "Create account" screen.
Auth is JWT-based (`Authorization: Bearer <token>`), issued by `/api/auth/login`,
`/api/auth/signup`, and `/api/auth/google`.

On signup, the new account gets a "confirm your account" email with a link back
to `FRONTEND_URL` carrying a `confirmToken`; the frontend should read that token
and call `POST /api/auth/verify-email`. The account is usable right away (the
signup response still returns a token), but `user.emailVerified` stays `false`
until the link is clicked — surface that in the UI if you want to nudge
confirmation. Signing in with Google marks the email verified immediately since
Google has already done that check.

Outgoing email (account confirmation, password reset) goes through
`src/lib/mailer.js`, which uses SMTP if `SMTP_HOST` is set in `.env`, and
otherwise logs the email content to the console — handy for local development
without real credentials.

Google sign-in (`src/lib/socialAuth.js`) verifies the ID token the frontend gets
from Google Identity Services against `GOOGLE_CLIENT_ID`. Leave that env var
blank to keep Google sign-in disabled.

## API shape

- `POST /api/auth/signup` `{name, email, password}` → `{token, user}` (sends a confirmation email)
- `POST /api/auth/login` `{email, password}` → `{token, user}`
- `POST /api/auth/google` `{idToken}` → `{token, user}` (Google Identity Services ID token)
- `GET /api/auth/me` → `{user}`
- `POST /api/auth/verify-email` `{token}` → success message (confirms the account)
- `POST /api/auth/resend-verification` (auth required) → success message
- `POST /api/auth/forgot-password` `{email}` → generic success message
- `POST /api/auth/reset-password` `{token, password}` → success message
- `GET /api/bootstrap` → one combined snapshot of every collection (what the
  frontend loads right after login)
- Per-resource REST endpoints under `/api/{rooms,staff,services,clients,
  appointments,invoices,membership-plans,member-subs,package-templates,
  client-packages,campaigns,rewards}` — `GET` list, `POST` create, `DELETE /:id`,
  plus a few resource-specific actions (`POST /api/appointments/:id/complete`,
  `POST /api/client-packages` sells + invoices in one call, `PATCH
  /api/client-packages/:id/use-session`, `PATCH /api/campaigns/:id/send`,
  `POST /api/clients/:id/add-points`).

All of the above (except `/api/auth/*` and `/health`) require the `Authorization`
header — this is one shared workspace for every signed-in user, not a
per-account data silo.
