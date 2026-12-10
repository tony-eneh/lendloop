# Running LendLoop in production

What I would change before real neighbors rely on it, roughly in priority order.

## Secrets and keys

- Store `LENDLOOP_WEBHOOK_SECRET` in a secret manager and inject it into Convex and n8n at deploy time. In n8n, move it from `$env` into a credential (for example a Header Auth or custom credential read by the Code node) and set `N8N_BLOCK_ENV_ACCESS_IN_NODE=true` again.
- Use separate secrets per direction (Convex to n8n, n8n to Convex) and per environment, and support two active secrets during rotation (verify against both, sign with the new one).
- Include the HTTP method and path in the signed string so a signature for one endpoint cannot be replayed against another within the 5 minute window.
- Use Clerk production instances and keys, and a Convex production deployment (`npx convex deploy`) with its own env vars.

## n8n

- Run n8n with PostgreSQL instead of SQLite, in queue mode with Redis and separate workers, and external task runners for Code nodes.
- Put it behind HTTPS (reverse proxy), set `N8N_SECURE_COOKIE=true`, keep the editor on a private network or behind SSO, and expose only `/webhook/lendloop/*` publicly.
- Replace the mock notifications with a real provider (SES, Postmark, Resend, Slack) configured as n8n credentials, with bounce and unsubscribe handling.
- Keep workflows in git and deploy them via the n8n API or CLI in CI, instead of editing in the UI.
- Make the error workflow alert a human channel too (Slack, PagerDuty), not only Convex.
- Replace the static-data dedupe in the notification workflow with a durable store if duplicate emails matter.

## Convex and the data model

- Paginate `tools.list`, loan lists and admin views (`usePaginatedQuery`), and compute availability with a denormalized "current loan" field instead of one query per tool.
- Move from per-request scheduling to the `@convex-dev/workpool` or `@convex-dev/action-retrier` components for bounded concurrency and built-in retry policies.
- Add a dead-letter view and a "retry now" button for failed deliveries.
- Rate-limit requests per user (for example `@convex-dev/rate-limiter`) to stop request spam.
- Sync users from Clerk webhooks (`user.created`, `user.updated`, `user.deleted`) via a signed Convex HTTP action instead of only on sign-in, and handle account deletion (anonymize loans, delete tools).
- Add an audit log for admin actions (removals, role and Trusted Lender changes).
- Store per-user time zones and compute "today" and overdue status in the user's zone.

## Photos

- Check the file's magic bytes in an action instead of trusting the upload's Content-Type, then re-encode and strip EXIF metadata (location data in phone photos) before attaching.
- Serve resized thumbnails through a CDN or image service rather than the original upload.
- Add moderation for public photos (report button, admin review queue).

## Privacy and compliance

- Publish a privacy notice; collect only name and email; define retention for loans, deliveries and automation events (for example delete delivery payloads after 30 days, since they contain an email address).
- Let lenders and borrowers exchange contact details only after approval, through the app.

## Operations

- CI: typecheck, tests, `next build`, and an n8n workflow lint (import into a throwaway container) on every pull request.
- Preview deployments (Vercel + Convex preview deployments) and staged rollout.
- Monitoring: Convex log streaming to Datadog or Axiom, n8n execution metrics, uptime checks on the webhook and HTTP endpoints, alerts on failed deliveries.
- Error tracking (Sentry) in Next.js.
- Security headers and a Content Security Policy that allows only Clerk and Convex origins.
- End-to-end tests (Playwright) for the main flows with Clerk test users.
