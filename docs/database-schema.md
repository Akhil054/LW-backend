# Database schema

PostgreSQL 17: Supabase for the demo, plain PostgreSQL in production. The source of truth is the Drizzle schema in [`src/database/`](../src/database): one file per area (`website.schema.ts` for the schema and enums, `admin.schema.ts`, `demo-requests.schema.ts`, `contact-enquiries.schema.ts`, `job-applications.schema.ts`, `job-openings.schema.ts`, `customers.schema.ts`), all re-exported by [`schema.ts`](../src/database/schema.ts). The SQL migrations are in [`drizzle/`](../drizzle). Last updated 4 December 2026.

## Overview
- All tables live in the **`website`** schema, not `public`, because Supabase exposes `public` through its REST API with a public key.
- Default access to the schema is revoked, and **row-level security is on with no policies**, so only the backend's own database role (the table owner) can read or write.
- The three form tables are independent of each other. Since `0004`, their `updated_by` points to `admin_users`; replies and status history point to a submission by `(submission_type, submission_id)`.
- Since `0006`, job applications point to the opening they were for (`job_opening_id`). Since `0007`, the website's customers and case studies live in `customers`, managed in the admin panel.
- Reference numbers come from one sequence per table, formatted by `website.format_reference(prefix, n)` (zero-padded to at least 4 digits and never truncated: `LW-DR-0007`, `LW-DR-12345`).

## ERD
```mermaid
erDiagram
    DEMO_REQUESTS {
        bigint id PK "identity"
        text reference_no UK "LW-DR-0001…"
        text full_name "NOT NULL"
        text company_name "NOT NULL"
        text work_email "NOT NULL (business email)"
        text product_slug "NOT NULL (product or service)"
        text country_code "nullable, paired with phone"
        text phone_number "nullable, paired with country code"
        date preferred_date "nullable"
        text business_requirements "nullable, <= 2000"
        text additional_comments "nullable, <= 1000"
        timestamptz consent_at "NOT NULL"
        text source_page "NOT NULL"
        demo_request_status status "new | contacted | closed | rejected"
        bigint updated_by FK "admin_users, nullable"
        text ip_hash "nullable, salted SHA-256"
        text user_agent "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    CONTACT_ENQUIRIES {
        bigint id PK "identity"
        text reference_no UK "LW-CE-0001…"
        text full_name "NOT NULL"
        text email "NOT NULL"
        text country_code "NOT NULL"
        text phone_number "NOT NULL"
        text company_name "nullable"
        text enquiry_type "7 PBI types"
        text subject "3-150 characters"
        text message "NOT NULL"
        timestamptz consent_at "NOT NULL"
        text source_page "NOT NULL"
        contact_enquiry_status status "new | contacted | closed"
        bigint updated_by FK "admin_users, nullable"
        text ip_hash "nullable"
        text user_agent "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    JOB_APPLICATIONS {
        bigint id PK "identity"
        text reference_no UK "LW-JA-0001…"
        text full_name "NOT NULL"
        text email "NOT NULL"
        text country_code "NOT NULL"
        text phone_number "NOT NULL"
        text job_slug "opening's slug, or general"
        bigint job_opening_id FK "job_openings, nullable"
        text job_title "title when applied, <= 120"
        text resume_file_name "safe base name, <= 200"
        text resume_mime_type "pdf | doc | docx"
        integer resume_size_bytes "1 .. 5242880"
        bytea resume_data "the file"
        timestamptz consent_at "NOT NULL"
        text source_page "NOT NULL"
        job_application_status status "new | contacted | closed | rejected"
        bigint updated_by FK "admin_users, nullable"
        text ip_hash "nullable"
        text user_agent "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    ADMIN_USERS {
        bigint id PK "identity"
        text name "NOT NULL"
        text email UK "lowercase"
        text password_hash "scrypt + per-user salt"
        admin_role role "ADMIN | VIEWER"
        boolean is_active "default true"
        timestamptz last_login_at "nullable"
        timestamptz created_at
        timestamptz updated_at
        bigint updated_by FK "admin_users, nullable"
    }
    SUBMISSION_REPLIES {
        bigint id PK "identity"
        submission_type submission_type "DEMO | CONTACT | JOB"
        bigint submission_id "id in that form's table"
        text subject "3-150"
        text body "10-5000"
        text sent_to "submitter's email"
        bigint sent_by FK "admin_users"
        email_status email_status "SENT | FAILED"
        text email_error "nullable"
        timestamptz created_at
    }
    SUBMISSION_STATUS_HISTORY {
        bigint id PK "identity"
        submission_type submission_type "DEMO | CONTACT | JOB"
        bigint submission_id "id in that form's table"
        text from_status
        text to_status
        text note "nullable, <= 500"
        bigint changed_by FK "admin_users"
        timestamptz created_at
    }
    JOB_OPENINGS {
        bigint id PK "identity"
        text slug UK "URL id, never changes"
        text title "3-120"
        text headline "10-300"
        text_array requirements "1-20 points"
        text_array responsibilities "1-20 points"
        smallint experience_min_years "0-40"
        smallint experience_max_years "nullable = N+ years"
        employment_type employment_type "full_time | internship"
        work_mode work_mode "onsite | hybrid | remote"
        text location "2-100"
        date application_deadline "nullable = open until closed"
        job_opening_status status "draft | published | closed"
        timestamptz published_at "first publish"
        bigint created_by FK "admin_users"
        bigint updated_by FK "admin_users, nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    CUSTOMERS {
        bigint id PK "identity"
        text slug UK "URL id, never changes"
        text name "2-100"
        text industry "category badge, 2-80"
        text product_slug "one of the 5 products"
        text outcome "card text, 10-200"
        text summary "case study intro, 10-400"
        text_array challenge "1-5 paragraphs"
        text_array delivered "1-12 points"
        jsonb results "1-6 of title, description, icon"
        bytea logo_data "nullable"
        text logo_mime_type "png | jpeg | webp, nullable"
        integer logo_size_bytes "1-524288, nullable"
        smallint display_order "0-999, lower first"
        customer_status status "draft | published | hidden"
        timestamptz published_at "first publish"
        bigint created_by FK "admin_users, null = seeded"
        bigint updated_by FK "admin_users, nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    JOB_OPENINGS |o--o{ JOB_APPLICATIONS : "job_opening_id"
    ADMIN_USERS ||--o{ JOB_OPENINGS : creates
    ADMIN_USERS |o--o{ CUSTOMERS : creates
    ADMIN_USERS ||--o{ SUBMISSION_REPLIES : sends
    ADMIN_USERS ||--o{ SUBMISSION_STATUS_HISTORY : changes
    ADMIN_USERS |o--o{ DEMO_REQUESTS : "updated_by"
    ADMIN_USERS |o--o{ CONTACT_ENQUIRIES : "updated_by"
    ADMIN_USERS |o--o{ JOB_APPLICATIONS : "updated_by"
```

## Tables
### `website.demo_requests`: Request a Demo (PBI §4.9)
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint identity | no | Primary key |
| `reference_no` | text | no | Unique; default from `demo_request_ref_seq` → `LW-DR-0001` |
| `full_name` | text | no | |
| `company_name` | text | no | |
| `work_email` | text | no | Business email, stored lower-cased |
| `product_slug` | text | no | Product or service of interest (or `not-sure`) |
| `country_code` | text | yes | Contact Number is optional; present only together with `phone_number` |
| `phone_number` | text | yes | Digits only |
| `preferred_date` | date | yes | |
| `business_requirements` | text | yes | ≤ 2000 characters |
| `additional_comments` | text | yes | ≤ 1000 characters |
| `consent_at` | timestamptz | no | When privacy consent was given |
| `source_page` | text | no | Page the form was sent from |
| `status` | text | no | `new` (default), `contacted`, `closed` |
| `ip_hash` | text | yes | Salted SHA-256 of the client IP (only when `IP_HASH_SALT` is set); raw IPs are never stored |
| `user_agent` | text | yes | ≤ 300 characters |
| `created_at`, `updated_at` | timestamptz | no | Default `now()` |

Constraints:
- `demo_requests_reference_no_unique`
- `status`: enum `demo_request_status` (new, contacted, closed, rejected), default `new`
- `demo_requests_phone_pair_check`: country code and number are both null or both set
- `demo_requests_business_requirements_length_check` (≤ 2000)
- `demo_requests_additional_comments_length_check` (≤ 1000)
- `demo_requests_full_name_length_check` (2–100), `demo_requests_email_length_check` (`work_email` ≤ 254), `demo_requests_company_name_length_check` (2–150)
- `demo_requests_phone_number_digits_check`: digits only, 6–14 (or null)
- `demo_requests_country_code_check`: one of the 8 country codes (or null)
- `product_slug` values are checked by the API only (by decision)

Indexes:
- `created_at DESC`
- `status`
- **`demo_requests_duplicate_idx`** on `(lower(work_email), product_slug, created_at DESC)`: the 24-hour duplicate check

### `website.contact_enquiries`: Contact Us (PBI §4.10)
| Column | Type | Null | Notes |
|---|---|---|---|
| `id`, `reference_no` | | no | As above; `LW-CE-0001` |
| `full_name`, `email` | text | no | Email lower-cased |
| `country_code`, `phone_number` | text | no | |
| `company_name` | text | yes | |
| `enquiry_type` | text | no | `PRODUCT_ENQUIRY`, `CUSTOM_PRODUCT_DEVELOPMENT`, `TECHNOLOGY_SERVICES`, `BUSINESS_COLLABORATION`, `TECHNICAL_SUPPORT`, `CAREER_OPPORTUNITIES`, `OTHER` |
| `subject` | text | no | 3–150 characters |
| `message` | text | no | |
| `consent_at`, `source_page`, `status`, `ip_hash`, `user_agent`, `created_at`, `updated_at` | | | As above |

Constraints:
- `contact_enquiries_reference_no_unique`
- `status`: enum `contact_enquiry_status` (new, contacted, closed), default `new`
- `contact_enquiries_enquiry_type_check`
- `contact_enquiries_subject_length_check`
- `contact_enquiries_full_name_length_check` (2–100), `contact_enquiries_email_length_check` (≤ 254), `contact_enquiries_company_name_length_check` (2–150, or null)
- `contact_enquiries_phone_number_digits_check`: digits only, 6–14
- `contact_enquiries_message_length_check` (10–2000)
- `country_code` values are checked by the API only (by decision)

Indexes:
- `created_at DESC`
- `status`

### `website.job_applications`: Careers application (PBI §4.11)
| Column | Type | Null | Notes |
|---|---|---|---|
| `id`, `reference_no` | | no | As above; `LW-JA-0001` |
| `full_name`, `email`, `country_code`, `phone_number` | text | no | |
| `job_slug` | text | no | The opening's slug when applied for, or `general` (kept if the opening changes later) |
| `job_opening_id` | bigint | yes | → `job_openings.id`; null for a general application and for the retired sample roles |
| `job_title` | text | no | The opening's title when applied for (≤ 120), so later edits never change an application |
| `resume_file_name` | text | no | Safe base name only, ≤ 200 characters |
| `resume_mime_type` | text | no | Derived from the verified extension |
| `resume_size_bytes` | integer | no | 1 – 5,242,880 |
| `resume_data` | bytea | no | The file, after the magic-byte check |
| `consent_at`, `source_page`, `status`, `ip_hash`, `user_agent`, `created_at`, `updated_at` | | | As above |

Constraints:
- `job_applications_reference_no_unique`
- `status`: enum `job_application_status` (new, contacted, closed, rejected), default `new`
- `job_applications_job_opening_id_job_openings_id_fk`: an opening with applications cannot be deleted (only closed)
- `job_applications_general_has_no_opening_check`: a `general` application has no opening
- `job_applications_job_title_length_check` (≤ 120)
- (The fixed `job_applications_job_slug_check` was dropped in `0006`.)
- `job_applications_resume_mime_type_check`
- `job_applications_resume_size_check`
- `job_applications_resume_file_name_length_check`
- `job_applications_full_name_length_check` (2–100), `job_applications_email_length_check` (≤ 254)
- `job_applications_phone_number_digits_check`: digits only, 6–14
- `country_code` values are checked by the API only (by decision)

Indexes:
- `created_at DESC`
- `status`
- `job_opening_id`

### `website.job_openings`: openings on the website's Careers page (admin panel)
Created and edited in the admin panel. The website lists `published` openings whose deadline (an India calendar day, inclusive) has not passed.

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint identity | no | |
| `slug` | text | no | Unique; made from the title on create and never changed; never `general` |
| `title`, `headline`, `location` | text | no | 3–120, 10–300, 2–100 characters |
| `requirements`, `responsibilities` | text[] | no | 1–20 points each (each ≤ 300, checked by the API) |
| `experience_min_years`, `experience_max_years` | smallint | min no, max yes | 0–40; max null = "min or more" |
| `employment_type`, `work_mode` | enums | no | `full_time · internship`, `onsite · hybrid · remote` |
| `application_deadline` | date | yes | Null = open until closed |
| `status` | enum `job_opening_status` | no | `draft` (default) · `published` · `closed` |
| `published_at` | timestamptz | yes | First publish; required unless `draft` |
| `created_by`, `updated_by` | bigint | created no, updated yes | → `admin_users` |
| `created_at`, `updated_at` | timestamptz | no | |

Constraints: slug unique, format and length checks, the length checks above, list-size checks, `job_openings_experience_check`, `job_openings_published_at_check`. Index: `(status, application_deadline)`.

### `website.customers`: customer portfolio and case studies (admin panel)
Created and edited in the admin panel. The website's `/customers` page, each `/customers/<slug>` case study, the home page section and the sitemap show the `published` rows, ordered by `display_order` then `id`. Migration `0007` seeds the five sample customers (SteedGo, UrbanNest, RetailConnect, SmartFleet, BizFlow) as published, with their logos (SmartFleet has none), at orders 10–50 and `created_by` null.

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint identity | no | |
| `slug` | text | no | Unique; made from the name on create (`UrbanNest` → `urbannest`, a repeat gets `-2`) and never changed |
| `name` | text | no | 2–100 characters |
| `industry` | text | no | The category badge, 2–80 |
| `product_slug` | text | no | One of the website's 5 products |
| `outcome` | text | no | Short description on the card ("Outcome" on the case study), 10–200 |
| `summary` | text | no | Case study intro, 10–400 |
| `challenge` | text[] | no | 1–5 paragraphs (each ≤ 600, checked by the API) |
| `delivered` | text[] | no | 1–12 points (each ≤ 200, checked by the API) |
| `results` | jsonb | no | Array of 1–6 `{ title, description, icon }`; `icon` is one of the 16 names in `CUSTOMER_RESULT_ICONS` (checked by the API) |
| `logo_data`, `logo_mime_type`, `logo_size_bytes` | bytea, text, integer | yes | All three set or all null. PNG, JPEG or WebP only (type read from the content), 1–524,288 bytes, size = the data's length |
| `display_order` | smallint | no | 0–999, default 0; lower comes first |
| `status` | enum `customer_status` | no | `draft` (default) · `published` · `hidden` |
| `published_at` | timestamptz | yes | First publish; kept when hidden and published again; required unless `draft` |
| `created_by` | bigint | yes | → `admin_users`; null for the rows seeded by `0007` |
| `updated_by` | bigint | yes | → `admin_users` |
| `created_at`, `updated_at` | timestamptz | no | `updated_at` also versions the logo URL (`logoVersion`) |

Constraints: `customers_slug_unique`, `customers_slug_format_check`, `customers_slug_length_check` (≤ 80), the length checks above, `customers_product_slug_check`, `customers_challenge_count_check`, `customers_delivered_count_check`, `customers_results_is_array_check`, `customers_results_count_check`, `customers_logo_complete_check`, `customers_logo_mime_type_check`, `customers_logo_size_check`, `customers_display_order_check`, `customers_published_at_check`. Index: `(status, display_order)`. Nothing references this table.

### `website.admin_users`, `website.submission_replies`, `website.submission_status_history`: admin panel
- `admin_users`: created only with `npm run admin:create` (no seed data). Email unique and lowercase (`admin_users_email_lowercase_check`). Role `ADMIN` (everything) or `VIEWER` (read only).
- `submission_replies`: one row per reply email, kept even when sending failed (`email_status = FAILED`, `email_error`). Subject 3–150, body 10–5000. Index `(submission_type, submission_id, created_at DESC)`.
- `submission_status_history`: one row per status change, by an admin or automatically after a sent reply (`new` → `contacted`). Note ≤ 500. Same index.
- `admin_list_views`: when each admin last opened each list; submissions received later count as unread in the sidebar. Primary key `(admin_id, submission_type)`, deleted with the admin.
- `closed` means "done" in the admin panel.

## Other objects
| Object | Purpose |
|---|---|
| `website.demo_request_ref_seq`, `contact_enquiry_ref_seq`, `job_application_ref_seq` | Reference-number sequences |
| `website.format_reference(text, bigint)` | Formats reference numbers |
| Enums `job_opening_status`, `employment_type`, `work_mode`, `customer_status` | Job openings (`0006`) and customers (`0007`) |
| `drizzle.__drizzle_migrations` | Applied-migration log (Drizzle) |

## Migrations
| File | What it does |
|---|---|
| `0000_init.sql` | `website` schema, reference function, sequences, `demo_requests` and `contact_enquiries`, indexes, RLS |
| `0001_pbi_form_fields.sql` | PBI form fields: optional demo phone; `message` → `business_requirements`; `additional_comments`; drop `job_title`; contact `subject`; the 7 enquiry types (existing rows mapped); duplicate-check index |
| `0002_job_applications.sql` | `job_applications` table, its sequence, constraints, indexes, RLS |
| `0003_field_checks.sql` | 13 field checks, a safety net under the API's validation (same limits): name, email, company and message lengths, phone digits 6–14, the demo form's country code. Undo: `drizzle/down/0003_field_checks.down.sql` |
| `0004_admin_panel.sql` | Admin tables, per-form status enums (existing values kept), `updated_by` on the 3 form tables, RLS on the new tables. Undo: `drizzle/down/0004_admin_panel.down.sql` (deletes admin data) |
| `0005_admin_list_views.sql` | `admin_list_views (admin_id, submission_type, seen_at)`: when each admin last opened each list (sidebar unread counts), RLS. Undo: `drizzle/down/0005_admin_list_views.down.sql` |
| `0006_job_openings.sql` | `job_openings` table and its enums, RLS. Job applications: the fixed role list is dropped; `job_opening_id` and `job_title` added (existing rows keep their data and get their title filled in). Undo: `drizzle/down/0006_job_openings.down.sql` (deletes every opening) |
| `0007_customers.sql` | `customers` table and the `customer_status` enum, RLS, and the five sample customers with their logos (copied from the website's former `src/data/records/customers.ts`, `case-studies.ts` and `public/clients/`). Undo: `drizzle/down/0007_customers.down.sql` (deletes every customer) |

- **Applying:** `npm run db:migrate` runs pending files in order. A migration that adds checks refuses to apply (and changes nothing) if an existing row breaks a rule.
- **Undoing:** from `0003` on, each migration has a down script in `drizzle/down/`. `npm run db:rollback -- <tag>` runs it in one transaction; only the newest migration can be rolled back. Revert the matching change in `src/database/schema.ts` afterwards.
- **Never edit an applied migration.** Change the table's file in `src/database/` (e.g. `customers.schema.ts`), run `npm run db:generate`, review the new SQL, then migrate.
- **Tests:** `test/migrations.test.ts` applies these exact files to an in-memory PostgreSQL. It covers both a fresh database and one that already has rows, which `0001` converts. `test/jobOpenings.db.test.ts` covers `0006` and `test/customers.db.test.ts` covers `0007` (the seed, every check, and the down script). `test/fieldChecks.test.ts` covers `0003`: each check rejects bad rows and accepts values at the limits, the migration refuses bad existing rows, and the down script works and can be re-applied.

## Data notes
- **Personal data:** names, emails, phone numbers, messages and resumes. Logs never contain them (tested).
- **Retention and an admin view** are not yet decided. Until then, submissions stay in the database.
