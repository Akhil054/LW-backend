import request from 'supertest';
import { ADMIN_MESSAGES } from '../src/constants/messages.constants.js';
import {
  ADMIN_API,
  ADMIN_ORIGIN,
  createAdminApp,
  createAdminUser,
  signIn,
} from './helpers/admin.js';
import { createTestDatabase, type TestDatabase } from './helpers/testDatabase.js';

/** Each form's URL segment and how its records are named in its endpoint URLs. */
const TYPES = [
  { path: 'demo-requests', one: 'demo_request', many: 'demo_requests' },
  { path: 'contact-enquiries', one: 'contact_enquiry', many: 'contact_enquiries' },
  { path: 'job-applications', one: 'job_application', many: 'job_applications' },
];
const READS = [
  '/auth/get_current_admin',
  '/dashboard/get_dashboard_summary',
  '/job-applications/download_resume/1',
  ...TYPES.flatMap(({ path, one, many }) => [
    `/${path}/list_${many}`,
    `/${path}/export_${many}_csv`,
    `/${path}/get_${one}/1`,
  ]),
];
const CHANGES = TYPES.flatMap(({ path, one }) => [
  { method: 'patch', path: `/${path}/change_${one}_status/1`, body: { status: 'contacted' } },
  {
    method: 'post',
    path: `/${path}/send_${one}_reply/1`,
    body: { subject: 'Hello there', body: 'Thanks for writing to us.' },
  },
  { method: 'post', path: `/${path}/retry_${one}_reply/1/1`, body: {} },
]) as { method: 'patch' | 'post'; path: string; body: object }[];

let testDb: TestDatabase;
let viewerCookie: string;
let adminCookie: string;
const app = () => createAdminApp(testDb.db);
const send = (method: 'patch' | 'post', path: string) =>
  method === 'patch' ? request(app()).patch(path) : request(app()).post(path);

beforeAll(async () => {
  testDb = await createTestDatabase();
  await createAdminUser(testDb.db, 'ADMIN');
  await createAdminUser(testDb.db, 'VIEWER');
  viewerCookie = await signIn(app(), 'viewer@example.com');
  adminCookie = await signIn(app(), 'admin@example.com');
});
afterAll(async () => {
  await testDb.close();
});

describe('admin route protection', () => {
  it.each(READS)('GET %s needs a session (401)', async (path) => {
    const response = await request(app()).get(`${ADMIN_API}${path}`);
    expect(response.status).toBe(401);
    expect(response.body.message).toBe(ADMIN_MESSAGES.UNAUTHENTICATED);
  });

  it.each(CHANGES)('$method $path needs a session (401)', async ({ method, path, body }) => {
    const response = await send(method, `${ADMIN_API}${path}`)
      .set('Origin', ADMIN_ORIGIN)
      .send(body);
    expect(response.status).toBe(401);
  });

  it.each(CHANGES)(
    '$method $path is refused for a VIEWER (403)',
    async ({ method, path, body }) => {
      const response = await send(method, `${ADMIN_API}${path}`)
        .set('Origin', ADMIN_ORIGIN)
        .set('Cookie', viewerCookie)
        .send(body);
      expect(response.status).toBe(403);
      expect(response.body.message).toBe(ADMIN_MESSAGES.FORBIDDEN);
    }
  );

  it('a VIEWER can read', async () => {
    const response = await request(app())
      .get(`${ADMIN_API}/demo-requests/list_demo_requests`)
      .set('Cookie', viewerCookie);
    expect(response.status).toBe(200);
  });

  it('refuses an ADMIN change sent from another origin (CSRF)', async () => {
    const response = await request(app())
      .patch(`${ADMIN_API}/demo-requests/change_demo_request_status/1`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', adminCookie)
      .send({ status: 'contacted' });
    expect(response.status).toBe(403);
    expect(response.body.message).toBe(ADMIN_MESSAGES.ORIGIN_REJECTED);
  });

  it('is not mounted when the app has no admin settings', async () => {
    const { createApp } = await import('../src/app.js');
    const { silentLogger } = await import('./helpers/testDatabase.js');
    const response = await request(createApp({ db: testDb.db, logger: silentLogger })).get(
      `${ADMIN_API}/auth/get_current_admin`
    );
    expect(response.status).toBe(404);
  });
});
