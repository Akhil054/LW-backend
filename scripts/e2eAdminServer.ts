/**
 * The real API on a throwaway in-memory database, for the admin app's end-to-end tests.
 * Never touches Supabase. Seeds two admins (test-only passwords), one published job opening
 * (QA Engineer) and one submission per form (the application is for that opening).
 *
 * Usage: PORT=5055 ADMIN_ALLOWED_ORIGINS=http://localhost:3101 npm run e2e:admin-server
 */
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { createApp } from '../src/app.js';
import type { Database } from '../src/database/client.js';
import * as schema from '../src/database/schema.js';
import { createAdminUserRepository } from '../src/modules/admin-auth/admin-auth.repository.js';
import { createContactEnquiryService } from '../src/modules/contact-enquiries/contact-enquiries.service.js';
import { validateContactEnquiry } from '../src/modules/contact-enquiries/contact-enquiries.validator.js';
import { createDemoRequestService } from '../src/modules/demo-requests/demo-requests.service.js';
import { validateDemoRequest } from '../src/modules/demo-requests/demo-requests.validator.js';
import {
  attachApplicationRole,
  validateJobApplication,
} from '../src/modules/job-applications/job-applications.validator.js';
import { createJobApplicationService } from '../src/modules/job-applications/job-applications.service.js';
import { createJobOpeningSchema } from '../src/modules/job-openings/job-openings.validator.js';
import { createJobOpeningService } from '../src/modules/job-openings/job-openings.service.js';
import { createLogMailer } from '../src/integrations/mail/mailer.js';
import { createLogger } from '../src/common/helpers/logger.helper.js';
import { hashPassword } from '../src/common/helpers/password.helper.js';
import {
  validContactPayload,
  validDemoPayload,
  validJobApplicationPayload,
} from '../test/helpers/payloads.js';
import { validOpeningPayload } from '../test/helpers/jobOpenings.js';

/** Test-only credentials, matching leadwisdom-admin-web/tests/e2e/fixtures.ts. */
const E2E_PASSWORD = 'e2e-admin-password';

const port = Number(process.env.PORT ?? 5055);
const logger = createLogger('warn');
const client = new PGlite();
const db = drizzle(client, { schema }) as unknown as Database;
await migrate(drizzle(client), { migrationsFolder: './drizzle', migrationsSchema: 'drizzle' });

const users = createAdminUserRepository(db);
const passwordHash = await hashPassword(E2E_PASSWORD);
const seedAdmin = await users.insert({
  name: 'E2E Admin',
  email: 'admin@e2e.test',
  role: 'ADMIN',
  passwordHash,
});
await users.insert({ name: 'E2E Viewer', email: 'viewer@e2e.test', role: 'VIEWER', passwordHash });

const valid = <T>(result: { ok: true; data: T } | { ok: false }): T => {
  if (!result.ok) throw new Error('invalid seed payload');
  return result.data;
};
const meta = { ipHash: null, userAgent: null, receivedAt: new Date() };
await createDemoRequestService(db).createDemoRequest(
  valid(validateDemoRequest(validDemoPayload())),
  meta
);
await createContactEnquiryService(db).createContactEnquiry(
  valid(validateContactEnquiry(validContactPayload())),
  meta
);
const jobOpenings = createJobOpeningService(db);
await jobOpenings.create(createJobOpeningSchema.parse(validOpeningPayload()), seedAdmin!.id);
await createJobApplicationService(db).createJobApplication(
  valid(
    await attachApplicationRole(
      validateJobApplication({ ...validJobApplicationPayload(), jobSlug: 'qa-engineer' }),
      jobOpenings.resolveApplicationRole
    )
  ),
  meta
);

createApp({
  db,
  logger,
  admin: {
    sessionSecret: 'e2e-session-secret-'.repeat(2),
    allowedOrigins: (process.env.ADMIN_ALLOWED_ORIGINS ?? 'http://localhost:3101').split(','),
    mailer: createLogMailer(logger),
    mailFrom: 'Lead Wisdom Solutions <no-reply@leadwisdoms.com>',
    mailReplyTo: 'contact@leadwisdoms.com',
  },
}).listen(port, () => logger.warn({ port }, 'e2e admin API ready (in-memory database)'));
