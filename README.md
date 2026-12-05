# Lead Wisdom Solutions: website API

Express 5 + TypeScript API that receives the website's **Request a Demo**, **Contact Us** and **careers application** (with resume) submissions and stores them in PostgreSQL. It uses Supabase for the demo and plain PostgreSQL in production; only `DATABASE_URL` changes between them.

- API contract: [docs/api-contract.md](docs/api-contract.md) · Database schema and ERD: [docs/database-schema.md](docs/database-schema.md)
- Frontend: `../leadwisdom-website-web` (expects this API at `NEXT_PUBLIC_API_BASE_URL`, default `http://localhost:5000`)

## Stack
Express 5 · TypeScript · Drizzle ORM + node-postgres · Zod 4 · helmet · cors · express-rate-limit · pino / pino-http · Vitest + supertest + PGlite (in-memory PostgreSQL, no Docker needed)

## Setup
```bash
npm install
cp .env.example .env        # then paste your Supabase password into .env
npm run db:migrate          # creates the `website` schema, tables, sequences and RLS
npm run dev                 # http://localhost:5000/api/v1/health
```

## Scripts
| Script | What it does |
|---|---|
| `npm run dev` | Start with auto-reload (reads `.env`) |
| `npm run build` / `npm start` | Compile to `dist/` and run it |
| `npm test` | Unit and integration tests on an in-memory PostgreSQL (PGlite) |
| `npm run check` | Lint + typecheck + format check + tests |
| `npm run db:generate` | Create a new SQL migration after editing `src/database/schema.ts` |
| `npm run db:migrate` | Apply pending migrations to the database in `.env` |
| `npm run db:rollback -- <tag>` | Undo the newest migration with its down script in `drizzle/down/` (e.g. `0003_field_checks`) |
| `npm run admin:create -- --email <email> --name "<name>" [--role VIEWER]` | Create an admin panel user (asks for the password, min 12 characters; default role ADMIN) |
| `npm run e2e:admin-server` | The real API on a throwaway in-memory database with test admins and sample submissions (for the admin app's Playwright tests; never touches Supabase) |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm run db:cleanup-e2e` | Delete rows made by the website's end-to-end tests; resets numbering to 0001 if the tables end up empty |

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Health check (database reachability) |
| POST | `/api/v1/demo-requests` | Request a Demo → `LW-DR-…`; repeat within 24 h → 200 with the earlier reference |
| POST | `/api/v1/contact-enquiries` | Contact Us → `LW-CE-…` |
| POST | `/api/v1/job-applications` | Careers application with a Base64 resume (PDF/DOC/DOCX ≤ 5 MB, verified by content) → `LW-JA-…` |
| * | `/api/v1/admin/…` | Admin panel API (sign-in, lists, detail, status, replies, CSV, resume): see [api-contract.md §8](docs/api-contract.md) |

## Admin panel setup
1. Add to `.env`: `ADMIN_SESSION_SECRET` (`openssl rand -hex 32`, required: the API will not start without it), `ADMIN_ALLOWED_ORIGINS` (the admin app's URL, default `http://localhost:3001`), and optionally `MAIL_FROM` / `MAIL_REPLY_TO`.
2. Run `npm run db:migrate` (applies `0004_admin_panel`).
3. Create the first admin: `npm run admin:create -- --email you@leadwisdoms.com --name "Your Name"`.
4. Replies currently use a **development mailer**: they are stored and marked SENT, but no email leaves the server (the log says "email not sent"). Plug a real provider into `src/integrations/mail/mailer.ts` when one is chosen.

## Security
- **CORS:** only `ALLOWED_ORIGINS` may call the API from a browser.
- **Rate limit:** 5 submissions per 10 minutes per visitor IP, per form (configurable). Behind a proxy, set `TRUST_PROXY=true` so the real client IP is used.
- **Spam:** a honeypot field; bots get a decoy success and nothing is saved. Demo requests also reject duplicates (same email + interest within 24 h).
- **Uploads:** resumes are checked by extension, size and magic bytes; only a safe base name is stored; the body limit is 7 MB on that route only.
- **Headers:** helmet security headers; `X-Powered-By` removed; 10 KB body limit; JSON only.
- **Logs:** one line per request (method, path, status, duration, `X-Request-Id`). Never bodies, query strings, IPs or personal data; database errors are logged as type and code only. IPs are stored only as a salted hash, and only when `IP_HASH_SALT` is set.
- **Admin:** signed `HttpOnly; Secure; SameSite=Strict` session cookie (8 h), scrypt passwords, 5 sign-in attempts per 15 min per IP + email, Origin check on every change (CSRF), VIEWER read-only, `Cache-Control: no-store`.
- **Contract sync:** `test/frontendSync.test.ts` fails if the website's products, services, enquiry types, country codes, limits or messages drift from the API's.

## Database notes
- Tables live in the **`website`** schema, not `public`, because Supabase exposes `public` through its REST API. Row-level security is on with no policies, so only this backend's connection can read submissions.
- Reference numbers (`LW-DR-0001`, `LW-CE-0001`) come from PostgreSQL sequences, so they're unique even under concurrent submissions.
- Migrations are plain SQL in `drizzle/`. `0000_init.sql` was generated by Drizzle Kit, then extended by hand (marked `Hand-written`) with the reference function, schema permissions and RLS.

## Testing with the website (end to end)
The website's `@backend` Playwright tests submit both forms in a real browser against this API. They **write real rows**, so clean up afterwards.
```bash
# terminal 1: API. The test site runs on :3100, so allow that origin too.
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3100 npm run dev
# terminal 2: website
cd ../leadwisdom-website-web && npm run test:e2e:backend
# afterwards
npm run db:cleanup-e2e
```
Test rows use emails `e2e+…@example.com` (all three tables); the cleanup never touches any other row.

## Deploying (demo)
Any Node 22+ host works (Render, Railway, a VPS).
1. **Build:** `npm ci && npm run build`. **Start:** `npm start`. **Health check path:** `/api/v1/health`.
2. **Environment** (set in the host's dashboard, never in git):
   - `NODE_ENV=production` and `DATABASE_URL`, the Supabase session pooler with the password.
   - `ALLOWED_ORIGINS`, the website's real URL(s), comma-separated, e.g. `https://demo.leadwisdoms.com`.
   - `TRUST_PROXY=true`, since hosts put a proxy in front and the rate limit needs the real visitor IP.
   - `IP_HASH_SALT`, a long random secret (`openssl rand -hex 32`).
   - Optionally `DATABASE_SSL=verify-full` plus `DATABASE_CA_CERT`, Supabase's CA certificate (Project Settings → Database → SSL).
3. **Migrations:** run `npm run db:migrate` before (or as part of) each deploy. It only applies new files.
4. **Website:** set `NEXT_PUBLIC_API_BASE_URL` to the API's public URL and rebuild the site. Its CSP picks the origin up automatically.

The rate limiter keeps its counters in memory, so run **one** API instance (or add a shared store such as Redis before scaling out).

## Moving to production PostgreSQL
Nothing in the code is Supabase-specific.
1. Create the database and a role that owns it.
2. Point `DATABASE_URL` at it (set `DATABASE_SSL` to match that server).
3. Run `npm run db:migrate`.

The `website` schema, row-level security and reference numbering are created exactly as on Supabase. To carry over demo data, `pg_dump --schema=website` from Supabase and restore it, and the reference sequences come along.

## Structure
```
Feature modules, in the same layout as the SteedGo backend: each feature keeps its routes,
controller, service, repository and validator together in `src/modules/<feature>/`.
```
src/
  app.ts                 Express app factory (dependencies injected; used by tests)
  server.ts              Entry point: env, database pool, listen, graceful shutdown
  config/                env.config.ts: validated environment variables
  constants/             *.constants.ts: routes, status codes, messages, limits, reference prefixes
  database/              Drizzle client (client.ts) and schema: schema.ts re-exports one file per area
                         (website / admin / demo-requests / contact-enquiries / job-applications /
                         job-openings / customers .schema.ts),
                         plus shared columns.ts and checks.ts
  common/
    guards/              admin.guard.ts: admin session/role check, Origin check, no-store
    middleware/          *.middleware.ts: errors, request logging, JSON-only, CORS/helmet/rate limit
    helpers/             *.helper.ts: API response, logger, CSV, dates, password, session token,
                         submission (shared receipt/columns), submission-handler (shared form flow),
                         request-params (id route params), file-download (Content-Disposition), …
    validators/          shared-fields.validator.ts: Zod field rules shared by the forms
  integrations/mail/     mailer.ts (dev mailer; plug a real provider in here)
  modules/
    health/              GET /health
    demo-requests/       Request a Demo form (public POST): routes, controller, service, repository, validator
    contact-enquiries/   Contact Us form (public POST): same layout
    job-applications/    Careers application form (public POST): same layout, plus the admin resume download
    admin-auth/          Admin sign-in/out and session: controller, service, repository, validator
    admin-submissions/   Admin inbox shared by the 3 forms: lists, CSV export, detail, status changes
                         (per-form settings in admin-submissions.config.ts)
    admin-replies/       Reply emails to submitters: send, retry, template
    admin-dashboard/     Dashboard summary and the sidebar's unread counts
    job-openings/        Job openings: admin CRUD + the website's public list
    customers/           Customers + case studies: admin CRUD, logo upload, the website's public list and logos
  routes/v1/             admin.routes.ts: mounts every /api/v1/admin endpoint
drizzle/                 SQL migrations
scripts/            Maintenance scripts (e2e cleanup)
test/               Vitest suites + PGlite helper
```
