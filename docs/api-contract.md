# Lead Wisdom Solutions website API: contract v3

Status: **v3**, aligned with the final PBI (§4.9 Request a Demo, §4.10 Contact Us, §4.11 Careers). Last updated 4 December 2026.
Consumers: `leadwisdom-website-web` (Next.js) and `leadwisdom-admin-web` (the admin panel, §8). Any change here needs a matching change there. `test/frontendSync.test.ts` fails if the API and the website drift apart.

**Changes since v2**
- Job openings are managed in the admin panel. New public `GET /api/v1/jobs/list_open_jobs` (§3.5); a job application's `jobSlug` must name an **open** opening or be `general` (§3.4).
- Customers and their case studies are managed in the admin panel. New public `GET /api/v1/customers/list_published_customers` and `GET /api/v1/customers/get_customer_logo/:slug` (§3.6, §3.7).
- Every admin URL now names its action, e.g. `/auth/login_admin`, `/demo-requests/list_demo_requests` (§8). The public form POSTs and `/health` are unchanged.

**Changes since v1**
- Request a Demo: Contact Number is now optional; `message` → `businessRequirements`; new `additionalComments`; `jobTitle` removed; duplicate requests return **200** with the earlier reference.
- Contact Us: new required `subject`; `enquiryType` uses the PBI's 7 types.
- New: `POST /api/v1/job-applications`, a careers application with a resume.
- Every success response now includes `data.duplicate`.

## 1. Basics

| Item | Value |
|---|---|
| Base URL | `NEXT_PUBLIC_API_BASE_URL` on the website (local: `http://localhost:5000`) |
| Prefix | `/api/v1` |
| Format | JSON only: `Content-Type: application/json`, `Accept: application/json` |
| Request size | ≤ 10 KB; **job applications ≤ 7 MB** (they carry a Base64 resume); admin requests ≤ 64 KB; **admin logo uploads ≤ 1 MB**. Larger → 413 |
| Time zone | All timestamps are ISO 8601 in UTC, e.g. `2026-12-02T10:15:30.000Z` |
| Auth | None for the public endpoints (§3), which are protected by validation, a honeypot, rate limiting and CORS. The admin API has its own sign-in (§8) |
| CORS | Only origins listed in `ALLOWED_ORIGINS`. Methods `GET, POST, OPTIONS`; headers `Content-Type, Accept`; preflight cached 10 minutes. Other origins get no CORS headers, so browsers block them |
| Request id | Every response carries `X-Request-Id` (a safe incoming value is echoed, otherwise a UUID). Quote it when reporting a problem |

## 2. Response envelopes

**Success** (201 created, or 200 for a duplicate)
```json
{
  "success": true,
  "message": "Demo request received.",
  "data": {
    "id": "42",
    "referenceNo": "LW-DR-0042",
    "createdAt": "2026-12-02T10:15:30.000Z",
    "duplicate": false
  }
}
```
- `id`: string. `referenceNo`: shown to the visitor.
- `duplicate`: `true` only on the 200 duplicate reply (§3.2); `createdAt` is then the original request's time.

**Error**
```json
{
  "success": false,
  "message": "Please correct the highlighted fields.",
  "errors": [{ "field": "workEmail", "message": "Enter an email address in the correct format, like name@company.com." }]
}
```
- `errors` is present only for validation failures. `field` uses the request's field names, and the website shows each message under that field.
- Error messages are worded exactly like the website's own validation messages.

| Status | When | Website behaviour |
|---|---|---|
| 201 | Saved (or honeypot triggered; see §5) | Success panel with `referenceNo` |
| 200 | Duplicate demo request (§3.2) | "We already have your request" panel with the earlier `referenceNo` |
| 400 | Validation failed (with `errors`) or malformed JSON (without) | Field errors / generic message |
| 404 | Unknown route | Generic message |
| 413 | Body over the limit | Generic message |
| 415 | Not `application/json` | Generic message |
| 429 | Rate limit hit (`Retry-After` header) | "Too many requests" message |
| 500 | Unexpected error (no internal details leaked) | "Server problem" message |

## 3. Endpoints

### 3.1 `GET /api/v1/health`
`200 { "success": true, "message": "ok", "data": { "status": "ok", "database": "ok" } }`. If the database is unreachable, `database` is `"error"` and the status is 503.

### 3.2 `POST /api/v1/demo-requests` (PBI §4.9)

| Field | Type | Required | Rules |
|---|---|---|---|
| `fullName` | string | ✅ | Trimmed, 2–100 characters, letters plus space `. ' -`, starting with a letter |
| `companyName` | string | ✅ | Trimmed, 2–150 characters |
| `workEmail` | string | ✅ | The **Business Email**. Valid email, ≤ 254 characters; stored lower-cased |
| `productSlug` | string | ✅ | The **Product or Service of Interest**: one of the slugs in §4 |
| `countryCode` | string | — | **Contact Number** (optional). Required only when `phoneNumber` is given: one of `+91 +33 +1 +44 +971 +61 +65 +49` |
| `phoneNumber` | string | — | Optional. When given: digits only; `+91` → 10 digits starting 6–9, others → 6–14 digits. Blank = not given (both stored as null) |
| `preferredDate` | string | — | `YYYY-MM-DD`, a real date, UTC yesterday … today + 366 days (one day of slack for the visitor's time zone) |
| `businessRequirements` | string | — | ≤ 2000 characters |
| `additionalComments` | string | — | ≤ 1000 characters |
| `consent` | boolean | ✅ | Must be `true` |
| `website` | string | ✅ | Honeypot: empty for real users (§5) |
| `sourcePage` | string | ✅ | Site path the form was sent from, ≤ 200 characters, starts with `/` |

- **Duplicate prevention (PBI "prevent duplicates"):** if the same email (case-insensitive) asked about the same `productSlug` in the last **24 hours**, nothing is saved. The reply is **200** with message `"We already have your request — our team will contact you shortly."` and the **earlier** receipt (`duplicate: true`).
  - Concurrent identical submissions are serialised with a PostgreSQL advisory lock, so a double click saves one row.
- Success message: `"Demo request received."` References: `LW-DR-0001`, `LW-DR-0002`, …

### 3.3 `POST /api/v1/contact-enquiries` (PBI §4.10)

| Field | Type | Required | Rules |
|---|---|---|---|
| `fullName` | string | ✅ | As above |
| `email` | string | ✅ | Valid email, ≤ 254 characters; stored lower-cased |
| `countryCode` | string | ✅ | Contact Number country code (see above) |
| `phoneNumber` | string | ✅ | Digits only; India / international rules as above |
| `companyName` | string | — | If given: 2–150 characters |
| `enquiryType` | string | ✅ | `PRODUCT_ENQUIRY` · `CUSTOM_PRODUCT_DEVELOPMENT` · `TECHNOLOGY_SERVICES` · `BUSINESS_COLLABORATION` · `TECHNICAL_SUPPORT` · `CAREER_OPPORTUNITIES` · `OTHER` |
| `subject` | string | ✅ | Trimmed, 3–150 characters |
| `message` | string | ✅ | Trimmed, 10–2000 characters |
| `consent` | boolean | ✅ | Must be `true` |
| `website` | string | ✅ | Honeypot (§5) |
| `sourcePage` | string | ✅ | As above |

Success message: `"Enquiry received."` References: `LW-CE-0001`, …

### 3.4 `POST /api/v1/job-applications` (PBI §4.11)

| Field | Type | Required | Rules |
|---|---|---|---|
| `fullName` | string | ✅ | As above |
| `email` | string | ✅ | As above |
| `countryCode` | string | ✅ | As above |
| `phoneNumber` | string | ✅ | As above |
| `jobSlug` | string | ✅ | The slug of an **open** opening (§3.5), or `general`. Format `^[a-z0-9]+(-[a-z0-9]+)*$`. A slug that is not open (closed, past its deadline or unknown) → 400 with `jobSlug`: `"This role is no longer open. Choose another opening or send a general application."` |
| `resume` | object | ✅ | `{ "fileName": "Ravi_CV.pdf", "contentBase64": "<Base64 of the file>" }` |
| `consent` | boolean | ✅ | Must be `true` |
| `website` | string | ✅ | Honeypot (§5) |
| `sourcePage` | string | ✅ | As above |

**Resume rules.** Checks run in this order, each failure returning a `resume` field error:
| Check | Error message |
|---|---|
| Present, valid Base64, not empty | `Attach your resume.` |
| Extension `.pdf`, `.doc` or `.docx` (any case) | `Upload your resume as a PDF, DOC or DOCX file.` |
| Decoded size ≤ 5 MB (5,242,880 bytes) | `Your resume must be 5 MB or smaller.` |
| **Content matches the extension** (magic bytes: `%PDF-`, OLE2 `D0 CF 11 E0…`, or ZIP + `word/` for DOCX) | `Upload your resume as a PDF, DOC or DOCX file.` |

- Only a safe base name of `fileName` is stored: no folders, and control or reserved characters are replaced.
- The stored MIME type is derived from the verified extension, never taken from the client.
- The file is stored in PostgreSQL (`bytea`); no file system or external storage is used.

Success message: `"Application received."` References: `LW-JA-0001`, …
The application stores the opening's id and its title at that moment (`jobTitle`), so later edits to the opening never change it.

### 3.5 `GET /api/v1/jobs/list_open_jobs`
The openings the website's `/careers` page lists: `published`, and the deadline (an India calendar day, inclusive) has not passed. Newest first. `Cache-Control: public, max-age=60`; the website re-reads it every 60 seconds.

`data.items[]`: `{ slug, title, headline, requirements: string[], responsibilities: string[], experienceMinYears, experienceMaxYears (null = "or more"), employmentType ("full_time" | "internship"), workMode ("onsite" | "hybrid" | "remote"), location, applicationDeadline ("YYYY-MM-DD" | null), publishedAt }`

### 3.6 `GET /api/v1/customers/list_published_customers`
The customers the website shows on `/customers`, each case study page `/customers/<slug>`, the home page and the sitemap: `published` only, in the admin's display order. `Cache-Control: public, max-age=60`; the website re-reads it every 60 seconds.

`data.items[]`:
| Field | Type | Notes |
|---|---|---|
| `slug` | string | The case study's URL id; never changes |
| `name`, `industry` | string | `industry` is the category badge |
| `productSlug` | string | One of the 5 products in §4 |
| `outcome` | string | The card's short description ("Outcome" on the case study) |
| `summary` | string | The case study's opening text |
| `challenge` | string[] | "The challenge", one paragraph each |
| `delivered` | string[] | "What we delivered" |
| `results` | `{ title, description, icon }[]` | "The results"; `icon` is one of `eye · clock · wrench · receipt · circleCheck · smartphone · boxes · workflow · trendingUp · gauge · calendarCheck · fileText · bot · shieldCheck · users · zap` |
| `logoVersion` | string \| null | Changes whenever the customer changes; null = no logo (the website shows a placeholder) |

### 3.7 `GET /api/v1/customers/get_customer_logo/:slug`
A published customer's logo: the image bytes with its `Content-Type` (`image/png`, `image/jpeg` or `image/webp`) and `Cache-Control: public, max-age=86400`. The website requests it from its own address, `/customer-logos/<slug>?v=<logoVersion>`, which Next.js forwards here; the version makes browsers fetch a replaced logo at once. 404 (JSON) for an unknown slug, a customer that is not published, or one without a logo.

## 4. Allowed `productSlug` values
Products (sample): `mobility-management-platform`, `society-management-system`, `business-management-platform`, `smart-analytics-platform`, `ai-automation-platform`
Services: `custom-product-development`, `web-application-development`, `mobile-application-development`, `cloud-devops`, `ai-business-automation`, `software-testing-qa`, `ui-ux-design`, `maintenance-technical-support`
Other: `not-sure`

## 5. Honeypot
If `website` is non-empty, the request is treated as a bot. It's checked before validation, so bots learn nothing. The reply is a normal-looking **201** with a dummy reference; **nothing is saved**, and the event is logged.

## 6. Rate limiting
Per client IP, **per endpoint**: 5 submissions per 10 minutes (`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MINUTES`). Every POST counts.
- **When exceeded:** 429 with `Retry-After` and `RateLimit` headers.
- **Storage:** counters live in memory, so run one API instance.
- **Behind a proxy:** set `TRUST_PROXY=true` so the real client IP is used.
- **Not limited:** the GET endpoints (`/health`, open jobs, customers, logos).

## 7. Stored data
See [database-schema.md](database-schema.md) for every table, column, constraint and index, plus the ERD.

## 8. Admin API (`/api/v1/admin`)
Used only by the admin app (`leadwisdom-admin-web`), which forwards `/api/v1/admin/*` to this API so the session cookie stays first-party. Every URL names its action. The route constants are `ADMIN_ROUTES`, `submissionRoutesFor`, `JOB_OPENING_ROUTES` and `CUSTOMER_ROUTES` in `src/constants/api.constants.ts`.

**Auth.**
- `POST /auth/login_admin` `{ email, password }` sets `lw_admin_session`: an HMAC-signed token in an `HttpOnly; Secure; SameSite=Strict` cookie, valid 8 hours.
- Wrong email or password → 401 `"Invalid email or password."`. Limited to 5 **failed** attempts per 15 minutes per IP + email (429); successful sign-ins don't count.
- `POST /auth/logout_admin` clears it.
- `GET /auth/get_current_admin` returns `{ admin: { id, name, email, role } }`.

**Guards.**
- No valid session → 401.
- `VIEWER` is read-only: every change below → 403.
- Every non-GET request must carry an `Origin` in `ADMIN_ALLOWED_ORIGINS` (CSRF), else 403.
- Responses are `Cache-Control: no-store`.
- Validation errors → 400 `"Please correct the highlighted fields."` with `errors: [{ field, message }]`. An error inside a list is reported against the whole list (e.g. `results`).

### 8.1 Submissions
`{path}` / `{one}` / `{many}` per form: `demo-requests` / `demo_request` / `demo_requests` · `contact-enquiries` / `contact_enquiry` / `contact_enquiries` · `job-applications` / `job_application` / `job_applications`.

| Method + path | Body / query | Response `data` |
|---|---|---|
| `GET /dashboard/get_dashboard_summary` | – | `{ types: [{ path, label, statuses, category: { param, label, values }, total, unread, counts: { <status>: n }, latest: [5 items] }] }`; `unread` = received since this admin last opened the list |
| `GET /{path}/list_{many}` | `page`, `pageSize` (≤ 50, default 20), `status`, `search` (name, email, phone, company, reference, and the form's own field by its words, e.g. "qa engineer"), `from`, `to` (YYYY-MM-DD, inclusive), `sort` (`createdAt`, `fullName`, `referenceNo`, `status`; `-` prefix = descending; default `-createdAt`), plus `productSlug` (demo) / `enquiryType` (contact) / `jobSlug` (careers) | `{ items: [{ id, referenceNo, fullName, email, company, category, status, createdAt }], total, page, pageSize }` |
| `GET /{path}/export_{many}_csv` | same filters, up to 5000 rows | CSV download (UTF-8 BOM, every cell quoted, cells starting with `= + - @` get a leading `'`) |
| `GET /{path}/get_{one}/:id` | – | `{ submission: <all fields except ipHash, userAgent, sourcePage and the resume bytes>, replies: [...], statusHistory: [...] }` (newest first) |
| `PATCH /{path}/change_{one}_status/:id` | `{ status, note? (≤ 500) }` | `{ status }`; 409 if unchanged |
| `POST /{path}/send_{one}_reply/:id` | `{ subject (3–150), body (10–5000) }` | 201 `{ reply: { id, subject, body, sentTo, sentByName, emailStatus, emailError, createdAt } }` |
| `POST /{path}/retry_{one}_reply/:id/:replyId` | – | `{ reply }`; 409 if already sent |
| `POST /{path}/mark_{many}_seen` | – | marks the list as read for this admin (`unread` → 0); allowed for VIEWER |
| `GET /job-applications/download_resume/:id` | `view=1` (optional) | the file as an attachment; with `view=1` a PDF opens in the browser (`inline`, no CSP on that response) |

**Statuses** (PostgreSQL enums): demo `new · contacted · closed · rejected`; contact `new · contacted · closed`; careers `new · contacted · closed · rejected`. `closed` = done. Every change sets `updated_by` and adds a status-history row.

**Replies.** Sent to the submitter's email with `Reply-To: MAIL_REPLY_TO`, using the shared "admin reply" template (user text HTML-escaped, plain-text version, company signature, reference). Stored even when sending fails (`emailStatus: "FAILED"`, `emailError`; 201 with message "The reply was saved, but the email could not be sent."). A sent reply moves `new` → `contacted` in the same transaction. **For now the mailer is a development one that logs and sends nothing.**

### 8.2 Job openings
Reading is open to every admin; changes need `ADMIN`. `:id` is the opening's numeric id; an unknown or malformed id → 404 `"Job opening not found."`.

| Method + path | Body | Response `data` |
|---|---|---|
| `GET /job-openings/list_job_openings` | – | `{ items: [opening] }`, most recently changed first |
| `GET /job-openings/get_job_opening/:id` | – | `{ opening }` |
| `POST /job-openings/create_job_opening` | content + `status` (`draft` default · `published`) | 201 `{ opening }`; the slug is made from the title (`-2`, `-3`… if taken) |
| `PUT /job-openings/update_job_opening/:id` | content | `{ opening }`; slug and status unchanged |
| `PATCH /job-openings/change_job_opening_status/:id` | `{ status: "draft" \| "published" \| "closed" }` | `{ opening }`; 409 if unchanged; the first publish time is kept |
| `DELETE /job-openings/delete_job_opening/:id` | – | `null`; 409 if it has applications (close it instead) |

Content: `title` (3–120), `headline` (10–300), `requirements` and `responsibilities` (1–20 points of ≤ 300; blank rows dropped), `experienceMinYears` (0–40), `experienceMaxYears` (null = "or more", else ≥ min and ≤ 40), `employmentType`, `workMode`, `location` (2–100), `applicationDeadline` (YYYY-MM-DD or null). Publishing with a deadline before today (India time) → 400 on `applicationDeadline`.

`opening` = every column of `job_openings` (camelCase) plus `applicationCount` and `isExpired` (published but past its deadline).

### 8.3 Customers (portfolio and case studies)
Reading is open to every admin; changes need `ADMIN`. `:id` is the customer's numeric id; an unknown or malformed id → 404 `"Customer not found."`.

| Method + path | Body | Response `data` |
|---|---|---|
| `GET /customers/list_customers` | – | `{ items: [customer] }`, in display order |
| `GET /customers/get_customer/:id` | – | `{ customer }` |
| `GET /customers/get_customer_logo/:id` | – | the logo image (drafts included, for the preview); 404 `"This customer has no logo."` |
| `POST /customers/create_customer` | content + `status` (`draft` default · `published` · `hidden`) | 201 `{ customer }`; the slug is made from the name (`-2`, `-3`… if taken); no `displayOrder` = 10 after the last customer |
| `PUT /customers/update_customer/:id` | content | `{ customer }`; slug, status and logo unchanged; no `displayOrder` = unchanged |
| `PATCH /customers/change_customer_status/:id` | `{ status: "draft" \| "published" \| "hidden" }` | `{ customer }`; 409 if unchanged; the first publish time is kept |
| `PUT /customers/upload_customer_logo/:id` | `{ contentBase64 }` (≤ 1 MB body) | `{ customer }`; adds or replaces the logo |
| `DELETE /customers/remove_customer_logo/:id` | – | `{ customer }` |
| `DELETE /customers/delete_customer/:id` | – | `null`; 409 `"This customer is on the website. Hide it first, then delete it."` if published |

Content (same limits as the `customers` table): `name` (2–100), `industry` (2–80), `productSlug` (one of the 5 products in §4), `outcome` (10–200), `summary` (10–400), `challenge` (1–5 paragraphs of ≤ 600), `delivered` (1–12 points of ≤ 200; blank rows dropped in both lists), `results` (1–6 of `{ title (1–80), description (1–200), icon }`, icons as in §3.6), `displayOrder` (optional, 0–999, lower first).

**Logo.** Checked in this order, each failure a `contentBase64` field error: present and valid Base64 (`"Choose a logo file."`); decoded size ≤ 512 KB (`"The logo must be 512 KB or smaller."`); **PNG, JPEG or WebP by its content** (magic bytes), never by name or browser type (`"The logo must be a PNG, JPEG or WebP image."`). SVG is refused because it can carry scripts. The stored type is the detected one.

`customer` = every column of `customers` (camelCase) except the logo bytes, plus `logoVersion` (null when there is no logo).

## 9. Not in v3
Real email delivery (development mailer only) · email notifications for new submissions · data retention and deletion · CAPTCHA.
