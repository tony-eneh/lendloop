# LendLoop

**Borrow what you need. Lend what you don't.**

LendLoop is a neighborhood tool-lending board. Neighbors list tools they are happy to lend, request to borrow each other's tools for a date range, and get notifications and overdue reminders from n8n workflows.

| Landing page (public) | Browse (signed in) |
| --- | --- |
| ![Landing page with the read-only tool list](docs/screenshots/landing.png) | ![Browse tools with category filters](docs/screenshots/browse.png) |
| **Admin: listings** | **Admin: loans with automation activity** |
| ![Admin listings table with search, category filter and pagination](docs/screenshots/admin-listings.png) | ![Admin loans table showing an overdue loan and its reminder](docs/screenshots/admin-loans.png) |

<p>
  <img src="docs/screenshots/phone-browse.png" alt="Browse on a phone" width="240" />
  &nbsp;
  <img src="docs/screenshots/phone-admin-menu.png" alt="Admin sidebar as a slide-out menu on a phone" width="240" />
</p>

Stack: Next.js 16 (App Router) · Clerk · Convex · n8n · TypeScript · Tailwind CSS + shadcn/ui · Vitest + convex-test.

## What is in the box

- **Public landing page** with a read-only list of available tools (name and category only) and a "Sign in to lend or borrow" button.
- **Signed-in app**: browse all tools with availability and a category filter, request a date range, and manage everything from *My listings*, *My requests* and *Incoming requests*.
- **Roles**: `user` and `admin`, enforced inside every Convex function.
- **Admin console** (`/app/admin`): a sidebar with Overview, Members, Listings, Loans and Automation. Each area is a data table with server-side pagination and filters (search, role, trust, category, loan status including overdue, event type and result) kept in the URL. Admins remove listings, mark Trusted Lenders and review every loan and automation run.
- **Works on phones**: mobile-first layouts, a slide-out menu (member nav and admin sidebar), 44 px touch targets and 16 px form text on touch screens, tables that scroll inside their card. Checked at 375, 768 and 1280 px wide.
- **Automation** with three n8n workflows: request notifications, daily overdue reminders and an error handler. Traffic in both directions is HMAC-signed, write-backs are idempotent and failures are visible in the app.
- **Listing photos** (optional): uploaded to Convex file storage and checked server-side. Tools without a photo get a category placeholder, and empty views have small illustrations.
- **Bonus**: each loan shows its recent automation activity, for example "Reminder sent 2 days ago" or "Notification failed 5 minutes ago".

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js App Router UI]
  end
  Clerk[(Clerk)]
  subgraph Convex
    F[Queries and mutations<br/>RBAC + loan state machine]
    S[Scheduler<br/>deliver + retry]
    H[HTTP actions<br/>/n8n/*]
    DB[(users, tools, loans,<br/>automationEvents,<br/>webhookDeliveries)]
  end
  subgraph n8n
    W1[Request notification]
    W2[Overdue reminders<br/>daily 09:00]
    W3[Error handler]
  end

  UI -->|sign in| Clerk
  UI -->|"Clerk session JWT (aud convex)"| F
  F --> DB
  F -->|loan created or status changed| S
  S -->|signed POST| W1
  W2 -->|signed GET overdue-loans| H
  W2 -->|signed POST reminder-status| H
  W1 & W2 -.->|on failure| W3
  W3 -->|signed POST automation-failure| H
  H --> DB
```

### Request flow

1. A loan mutation (`loans.request` or `loans.updateStatus`) changes the loan and, in the same transaction, inserts a `webhookDeliveries` row and schedules `notifications.deliver`. Either both happen or neither does.
2. `deliver` signs a minimal JSON payload and POSTs it to `N8N_REQUEST_WEBHOOK_URL` with a 10 s timeout.
3. On a non-2xx response or network error it retries with exponential backoff (30 s, 1 m, 2 m, 4 m, five attempts in total). Every attempt is recorded on the delivery row. When the last attempt fails, a `request_notification / failed` event is written so the failure shows up on the loan and in the admin view.
4. The n8n workflow verifies the signature, drops duplicate event ids, sends the (mock) notification and only then answers 200, so Convex knows the notification really happened.

### Overdue flow

1. n8n's schedule trigger runs daily at 09:00 and calls `GET /n8n/overdue-loans` (signed).
2. Convex returns approved loans whose `endDate` is before today and that have not been reminded today, each with an idempotency key `reminder:<loanId>:<YYYY-MM-DD>`.
3. n8n sends one reminder per loan and POSTs `{ loanId, idempotencyKey, status, detail }` to `/n8n/reminder-status`. A retried write-back finds the existing key and returns `200 { duplicate: true }` without creating a second record.

### Failures

The HTTP Request nodes retry three times. If a run still fails, n8n starts **LendLoop - Error handler** (configured as `settings.errorWorkflow` on both workflows), which logs the error and sends a signed report to `/n8n/automation-failure`. Convex stores it as a `failure` event keyed by workflow and execution id, and admins see it under *Automation activity*. On the Convex side, failed webhook deliveries are recorded the same way, so nothing fails silently on either side.

## Local setup

Prerequisites: Node 20+ (tested with Node 24), Docker, a free [Clerk](https://clerk.com) application.

### 1. Install and start Convex

```bash
npm install
npx convex dev
```

`npx convex dev` asks you to log in (or pick a local deployment), pushes the functions, writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` to `.env.local` and keeps watching. Leave it running. Without an account you can use a local backend: `CONVEX_AGENT_MODE=anonymous npx convex dev`.

The first push fails until `CLERK_JWT_ISSUER_DOMAIN` is set (step 2). That is expected.

### 2. Connect Clerk

1. In the Clerk dashboard create an application, then open **Integrations > Convex** and activate it. This sets `"aud": "convex"` on Clerk's session token, which `convex/auth.config.ts` expects (`applicationID: "convex"`). `ConvexProviderWithClerk` then sends the session token itself; no JWT template is needed.
2. Add the user's name and email to the token. Under **Configure > Sessions > Customize session token**, keep `aud` and add these claims, otherwise every user is stored as "Neighbor" with no email and notifications have nowhere to go:
   ```json
   {
     "aud": "convex",
     "email": "{{user.primary_email_address}}",
     "name": "{{user.full_name}}",
     "given_name": "{{user.first_name}}"
   }
   ```
3. Copy the **Frontend API URL** and set it on Convex:
   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
   ```
4. Copy `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` into `.env.local` (see `.env.example`). `next build` succeeds without them, but pages return an error at runtime until they are set.

### 3. Shared webhook secret

```bash
openssl rand -hex 32   # use the output below and in n8n/.env
npx convex env set LENDLOOP_WEBHOOK_SECRET <secret>
npx convex env set N8N_REQUEST_WEBHOOK_URL http://localhost:5678/webhook/lendloop/loan-events
```

For a Convex cloud deployment, n8n on your laptop is not reachable at `localhost`. Use a tunnel (for example `ngrok http 5678`) and set `N8N_REQUEST_WEBHOOK_URL` to the tunnel URL.

### 4. Start n8n and import the workflows

```bash
cp n8n/.env.example n8n/.env      # fill in LENDLOOP_WEBHOOK_SECRET, CONVEX_SITE_URL, N8N_ENCRYPTION_KEY
docker compose up -d
bash scripts/n8n-import.sh        # imports n8n/workflows/*.json and publishes all three
```

Open http://localhost:5678 and create the owner account. `CONVEX_SITE_URL` is your deployment's HTTP actions URL (`https://<deployment>.convex.site`, or `http://host.docker.internal:3211` for the local backend). Mock notifications are printed to the container log: `docker compose logs -f n8n`.

### 5. Run the app

```bash
npm run dev
```

Open http://localhost:3000, sign in and start lending.

### Make yourself an admin

Admin is never granted from the browser. Sign in once (this creates your user row), then:

```bash
npx convex run admin:setRole '{"email":"you@example.com","role":"admin"}'
```

Reload the app and the **Admin** tab appears.

### Demo data

```bash
npx convex run seed:demo
```

Adds three neighbors, five tools, a pending request and one overdue loan, so you can run the overdue workflow straight away: open it in n8n and click *Execute workflow* (it has a manual trigger next to the daily schedule), or from the CLI:

```bash
# A second task broker port avoids clashing with the running n8n instance.
docker compose exec -e N8N_RUNNERS_BROKER_PORT=5690 n8n n8n execute --id=lendloopOverdue1
```

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `CONVEX_DEPLOYMENT` | `.env.local` | Written by `npx convex dev`. |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Convex client URL used by the browser. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk publishable key. |
| `CLERK_SECRET_KEY` | `.env.local` | Clerk secret key, used by the Next.js proxy (server only). |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex env | Clerk Frontend API URL. Convex validates JWTs against it. |
| `LENDLOOP_WEBHOOK_SECRET` | Convex env and `n8n/.env` | Shared HMAC secret for both directions. |
| `N8N_REQUEST_WEBHOOK_URL` | Convex env | Production URL of the request notification webhook. |
| `CONVEX_SITE_URL` | `n8n/.env` | Convex HTTP actions base URL, as seen from n8n. |
| `N8N_ENCRYPTION_KEY` | `n8n/.env` | Encrypts n8n's stored credentials. |

Only the `.example` files are committed. `.env*.local`, `n8n/.env` and n8n's data volume are gitignored.

## Roles and access control

Every public Convex function starts with an identity check from `convex/lib/auth.ts`:

- `requireUser` resolves the caller from the verified Clerk JWT (`ctx.auth.getUserIdentity()`), never from an argument.
- `requireAdmin` additionally requires `role === "admin"`.
- `requireOwnTool` loads a tool and checks `ownerId` against the caller.

| Action | Who | Enforced in |
| --- | --- | --- |
| List, edit, delete a tool | Owner | `tools.create / update / remove` |
| Request to borrow | Any user except the owner | `loans.request` |
| Approve, decline, mark returned | The loan's lender | `loans.updateStatus` |
| Cancel a pending request | The loan's borrower | `loans.updateStatus` |
| Remove any listing, see all loans, Trusted Lender | Admin | `convex/admin.ts` |
| Grant admin | Server only (CLI or dashboard) | `admin.setRole` (internal mutation) |

The loan state machine lives in one table in `convex/loans.ts`:

```
requested ──lender──> approved ──lender──> returned
    ├──────lender──> declined
    └────borrower──> cancelled
```

Anything else is rejected. Further rules: dates must be valid ISO dates, start on or before end, not in the past and at most 30 days; a request cannot overlap an approved loan, and approval re-checks overlap (two pending requests for the same dates cannot both be approved). A tool that is currently lent out cannot be deleted; deleting a tool with pending requests declines them and notifies the borrowers.

Admin lists are paginated in Convex (`.paginate()` on an index, or on a search index for text search), so they stay cheap as tables grow; filters map to indexes (`by_status`, `by_category`, `by_kind_status`...) rather than scanning.

The UI hides what a user cannot do (for example the Admin tab), but that is convenience only. The proxy (`proxy.ts`) redirects signed-out visitors away from `/app`; the actual security boundary is the Convex functions.

## Security and data-minimization decisions

- **Signed in both directions.** `signature = hex(HMAC-SHA256(secret, "<timestamp>.<rawBody>"))`, sent as `X-LendLoop-Signature` with `X-LendLoop-Timestamp` (unix seconds). Signing the timestamp together with the raw body prevents tampering and replaying old requests. Receivers reject timestamps more than 5 minutes off and compare in constant time (`crypto.subtle.verify` in Convex, `crypto.timingSafeEqual` in n8n). The n8n webhook verifies against the raw body bytes (webhook `rawBody` option), not a re-serialized object.
- **Secrets stay out of code and exports.** The secret lives in the Convex environment and in the n8n container environment. The workflow JSON only contains `$env.LENDLOOP_WEBHOOK_SECRET` references and no credentials. In production I would move it to an n8n credential or external secret store (see PRODUCTION.md).
- **Idempotency.** Every automation write goes through `insertEventOnce`, which looks up a unique `idempotencyKey` first. Keys: `notify:<deliveryId>`, `reminder:<loanId>:<date>`, `n8n-failure:<workflow>:<executionId>`. Convex mutations are transactional, so the check and insert cannot race. The outbound event id is stable across retries, and n8n drops event ids it has already handled.
- **Minimal payloads.**
  - Public landing query returns `{ name, category }` only, as the brief asks: no ids, owners, descriptions or photos (covered by a test). The landing page shows a category icon instead of a photo.
  - Outbound webhook payload: event id and type, loan id, tool name, status, dates, and the recipient's first name and email. No borrower/lender names, user ids or tool descriptions.
  - Overdue endpoint returns only the borrower's first name and email, tool name and dates.
  - Signed-in users see other neighbors by first name only; emails are visible to admins only.
  - n8n logs mask email addresses (`b***@example.com`), and the verify step forwards only the parsed event, not request headers.
- **Photo uploads.** Only signed-in users get an upload URL. Attaching a photo is a mutation that re-checks the stored file: JPEG, PNG or WebP only (no SVG, which can carry scripts), at most 5 MB, and not already attached to another listing, so nobody can claim or later delete someone else's photo. Replacing, removing or deleting a tool deletes the old file. A daily cron (`convex/crons.ts`) deletes uploads that were never attached. Photos are shown to signed-in members only; the public list stays name and category.
- **Admin lists expose only what the table shows.** Member rows carry name, email, role, trust and join date; nothing else from the user record.
- **Server-side identity and roles.** User rows are created from the verified JWT by `users.store`; new users always get `role: "user"`. The client never sends a user id or role.
- **Error messages.** Domain errors are `ConvexError`s with user-facing messages; unexpected errors show a generic message in the UI.
- **Least exposure for n8n.** The compose file publishes n8n on `127.0.0.1` only, and Code nodes may only load the `crypto` built-in.

## Tests

```bash
npm test          # vitest + convex-test, runs against an in-memory Convex
npm run typecheck
```

`next build` needs `NEXT_PUBLIC_CONVEX_URL` (written by `npx convex dev`); the app fails fast without it. For a build-only CI check any URL works, e.g. `NEXT_PUBLIC_CONVEX_URL=https://example.convex.cloud npm run build`.

If your shell exports `NODE_ENV=production`, use `NODE_ENV=development npm install` so dev dependencies are installed.

| File | Covers |
| --- | --- |
| `tests/admin.test.ts` | Overview counts; members, listings, loans and automation tables page through every row exactly once; search by name or email; role, trust, category, status and overdue filters. |
| `tests/rbac.test.ts` | Public query leaks no owner fields; signed-out callers are rejected; users cannot edit or delete others' tools or act on others' loans; non-admins cannot call admin functions; admin powers work. |
| `tests/loans.test.ts` | Own-tool rule, date validation, overlap on request and on approval, state machine transitions, notification recipients, deleting tools with active loans. |
| `tests/http.test.ts` | `/n8n/*` endpoints via `t.fetch`: valid signature 200, bad signature 401, stale timestamp 401, missing headers 401, idempotent reminder write-back (exactly one record), failure reports. |
| `tests/images.test.ts` | Upload URL needs sign-in; photo shows on signed-in lists but never on the public one; wrong type, SVG and >5 MB rejected; no reusing another listing's photo; replace/remove/delete clean up files; the orphan sweep. |
| `tests/notifications.test.ts` | Signing helper (known HMAC vector, tamper, wrong secret, stale), outbound payload is signed and minimal, retries with backoff and a visible failure after the last attempt. |

## Project layout

```
app/                    Next.js routes: landing page; /app/(member) browse, listings, requests, incoming;
                        /app/admin overview, members, listings, loans, automation (sidebar layout)
components/ui/          shadcn/ui primitives, themed with LendLoop's colours in app/globals.css
components/admin/       Data table, pager, URL-synced filters and cursor pagination hook
components/             App pieces (cards, photo picker, illustrations) and the Convex + Clerk provider
convex/
  schema.ts             Tables and indexes
  lib/auth.ts           requireUser / requireAdmin / requireOwnTool
  lib/signing.ts        HMAC sign and verify (Web Crypto)
  tools.ts loans.ts     Public queries and mutations
  admin.ts              Admin-only functions, internal setRole
  lib/images.ts         Photo checks; images.ts + crons.ts sweep unattached uploads
  notifications.ts      Outbound webhook delivery with retries
  automation.ts http.ts Signed endpoints for n8n
  seed.ts               Demo data (internal)
n8n/workflows/          Exported workflow JSON (no secrets)
scripts/n8n-import.sh   Import and activate the workflows in the container
tests/                  Vitest + convex-test suites
docker-compose.yml      Local n8n
```

## Notes and trade-offs

- Dates are calendar dates compared in UTC. Good enough for a neighborhood; per-user time zones are listed in PRODUCTION.md.
- Notifications are mock "emails" logged by n8n. Swapping the mock Code node for a Send Email, Slack or Discord node with an n8n credential is the only change needed.
- n8n's duplicate-event memory uses workflow static data, which is a best-effort guard. Convex-side idempotency keys are the source of truth.
- See [PRODUCTION.md](PRODUCTION.md) for what I would change before running this for real.
