import request from 'supertest';
import { eq } from 'drizzle-orm';
import { ADMIN_MESSAGES } from '../src/constants/messages.constants.js';
import { JOB_OPENING_MESSAGES as JM } from '../src/constants/messages.constants.js';
import { VALIDATION_MESSAGES as M } from '../src/constants/messages.constants.js';
import { jobApplications, jobOpenings } from '../src/database/schema.js';
import { nextFreeSlug, slugFromTitle } from '../src/modules/job-openings/job-openings.service.js';
import {
  ADMIN_API,
  ADMIN_ORIGIN,
  createAdminApp,
  createAdminUser,
  signIn,
} from './helpers/admin.js';
import {
  dayFromToday,
  expireOpening,
  seedOpening,
  validOpeningPayload,
} from './helpers/jobOpenings.js';
import { validJobApplicationPayload } from './helpers/payloads.js';
import { createTestDatabase, resetDatabase, type TestDatabase } from './helpers/testDatabase.js';

let testDb: TestDatabase;
let adminCookie: string;
let viewerCookie: string;

const app = () => createAdminApp(testDb.db);
const admin = (
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
  cookie = adminCookie
) => {
  const agent = request(app());
  return agent[method](`${ADMIN_API}/job-openings${path}`)
    .set('Origin', ADMIN_ORIGIN)
    .set('Cookie', cookie);
};
const publicJobs = () => request(app()).get('/api/v1/jobs/list_open_jobs');
const apply = (jobSlug: string) =>
  request(app())
    .post('/api/v1/job-applications')
    .send({ ...validJobApplicationPayload(), jobSlug });
const fieldErrors = (body: { errors?: { field: string; message: string }[] }) =>
  Object.fromEntries((body.errors ?? []).map((error) => [error.field, error.message]));
const applications = () => testDb.db.select().from(jobApplications);

beforeAll(async () => {
  testDb = await createTestDatabase();
  await createAdminUser(testDb.db, 'ADMIN');
  await createAdminUser(testDb.db, 'VIEWER');
  adminCookie = await signIn(app(), 'admin@example.com');
  viewerCookie = await signIn(app(), 'viewer@example.com');
});
beforeEach(async () => {
  await resetDatabase(testDb.client);
});
afterAll(async () => {
  await testDb.close();
});

describe('slugs', () => {
  it.each([
    ['Full Stack Developer', 'full-stack-developer'],
    ['UI/UX Designer', 'ui-ux-designer'],
    ['  Café — Barista!! ', 'cafe-barista'],
    ['Mobile App Developer (Flutter/React Native)', 'mobile-app-developer-flutter-react-native'],
    ['General', 'general-role'],
    ['+++', 'job'],
  ])('%j → %s', (title, slug) => {
    expect(slugFromTitle(title)).toBe(slug);
  });

  it('picks the next free suffix', () => {
    expect(nextFreeSlug('qa', ['qa-engineer'])).toBe('qa');
    expect(nextFreeSlug('qa', ['qa', 'qa-2', 'qa-engineer'])).toBe('qa-3');
  });
});

describe('GET /api/v1/jobs/list_open_jobs (website)', () => {
  it('lists only published openings whose deadline has not passed, newest first', async () => {
    await seedOpening(testDb.db, { title: 'No Deadline Role' });
    await seedOpening(testDb.db, { title: 'Closes Today', applicationDeadline: dayFromToday(0) });
    const expired = await seedOpening(testDb.db, { title: 'Expired Role' });
    await expireOpening(testDb.db, expired.id);
    await seedOpening(testDb.db, { title: 'Draft Role', status: 'draft' });
    await seedOpening(testDb.db, { title: 'Closed Role', status: 'closed' });

    const response = await publicJobs();
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=60');
    const { items } = response.body.data;
    expect(items.map((job: { title: string }) => job.title)).toEqual([
      'Closes Today',
      'No Deadline Role',
    ]);
    expect(items[0]).toEqual({
      slug: 'closes-today',
      title: 'Closes Today',
      headline: 'Plan and run testing across our web and mobile apps.',
      requirements: ['1+ year of manual or automated testing', 'Basic SQL'],
      responsibilities: ['Write test plans', 'Report and verify bugs'],
      experienceMinYears: 1,
      experienceMaxYears: 3,
      employmentType: 'full_time',
      workMode: 'hybrid',
      location: 'Bengaluru, India',
      applicationDeadline: dayFromToday(0),
      publishedAt: expect.any(String),
    });
  });

  it('returns an empty list when nothing is open', async () => {
    expect((await publicJobs()).body.data).toEqual({ items: [] });
  });
});

describe('POST /api/v1/job-applications against openings', () => {
  it('links the application to the open opening and keeps its title even after edits', async () => {
    const opening = await seedOpening(testDb.db, {
      title: 'Backend Intern',
      employmentType: 'internship',
    });
    expect((await apply('backend-intern')).status).toBe(201);

    await admin('put', `/update_job_opening/${opening.id}`).send(
      validOpeningPayload({ title: 'Backend Engineer Intern' })
    );
    const [row] = await applications();
    expect(row).toMatchObject({
      jobSlug: 'backend-intern',
      jobOpeningId: opening.id,
      jobTitle: 'Backend Intern',
    });
  });

  it.each([
    ['a draft', { status: 'draft' }],
    ['a closed opening', { status: 'closed' }],
  ])('refuses %s and saves nothing', async (_label, overrides) => {
    await seedOpening(testDb.db, { title: 'Some Role', ...overrides });
    const response = await apply('some-role');
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body)).toEqual({ jobSlug: M.JOB_ROLE_CLOSED });
    expect(await applications()).toHaveLength(0);
  });

  it('refuses an opening whose deadline has passed', async () => {
    const opening = await seedOpening(testDb.db, { title: 'Some Role' });
    await expireOpening(testDb.db, opening.id);
    expect(fieldErrors((await apply('some-role')).body)).toEqual({ jobSlug: M.JOB_ROLE_CLOSED });
  });

  it('accepts applications on the deadline day itself', async () => {
    await seedOpening(testDb.db, { title: 'Some Role', applicationDeadline: dayFromToday(0) });
    expect((await apply('some-role')).status).toBe(201);
  });
});

describe('admin access', () => {
  it('requires sign-in', async () => {
    const response = await request(app()).get(`${ADMIN_API}/job-openings/list_job_openings`);
    expect(response.status).toBe(401);
  });

  it('lets a VIEWER read but not change', async () => {
    const opening = await seedOpening(testDb.db);
    expect((await admin('get', '/list_job_openings', viewerCookie)).status).toBe(200);
    expect((await admin('get', `/get_job_opening/${opening.id}`, viewerCookie)).status).toBe(200);
    expect(
      (await admin('post', '/create_job_opening', viewerCookie).send(validOpeningPayload())).status
    ).toBe(403);
    expect(
      (
        await admin('put', `/update_job_opening/${opening.id}`, viewerCookie).send(
          validOpeningPayload()
        )
      ).status
    ).toBe(403);
    expect(
      (
        await admin('patch', `/change_job_opening_status/${opening.id}`, viewerCookie).send({
          status: 'closed',
        })
      ).status
    ).toBe(403);
    expect((await admin('delete', `/delete_job_opening/${opening.id}`, viewerCookie)).status).toBe(
      403
    );
  });

  it('refuses changes from another origin', async () => {
    const response = await request(app())
      .post(`${ADMIN_API}/job-openings/create_job_opening`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', adminCookie)
      .send(validOpeningPayload());
    expect(response.status).toBe(403);
  });
});

describe('POST /admin/job-openings/create_job_opening', () => {
  it('creates a draft by default, with a slug made from the title', async () => {
    const response = await admin('post', '/create_job_opening').send(
      validOpeningPayload({ status: undefined })
    );
    expect(response.status).toBe(201);
    expect(response.body.message).toBe(JM.CREATED);
    expect(response.body.data.opening).toMatchObject({
      slug: 'qa-engineer',
      status: 'draft',
      publishedAt: null,
      applicationCount: 0,
      isExpired: false,
    });
  });

  it('publishes straight away and records the publish time', async () => {
    const response = await admin('post', '/create_job_opening').send(validOpeningPayload());
    expect(response.body.data.opening).toMatchObject({
      status: 'published',
      publishedAt: expect.any(String),
    });
  });

  it('gives a second opening with the same title its own slug', async () => {
    await admin('post', '/create_job_opening').send(validOpeningPayload());
    const second = await admin('post', '/create_job_opening').send(validOpeningPayload());
    expect(second.body.data.opening.slug).toBe('qa-engineer-2');
  });

  it('drops blank bullet rows and trims the rest', async () => {
    const response = await admin('post', '/create_job_opening').send(
      validOpeningPayload({ requirements: ['  Basic SQL  ', '', '   '] })
    );
    expect(response.body.data.opening.requirements).toEqual(['Basic SQL']);
  });

  it('accepts "N+ years" (no maximum) and no deadline', async () => {
    const response = await admin('post', '/create_job_opening').send(
      validOpeningPayload({
        experienceMinYears: 5,
        experienceMaxYears: null,
        applicationDeadline: '',
      })
    );
    expect(response.body.data.opening).toMatchObject({
      experienceMinYears: 5,
      experienceMaxYears: null,
      applicationDeadline: null,
    });
  });

  it('returns one message per invalid field', async () => {
    const response = await admin('post', '/create_job_opening').send({
      title: 'QA',
      headline: 'short',
      requirements: ['', ' '],
      responsibilities: Array.from({ length: 21 }, (_, i) => `Task ${i}`),
      experienceMinYears: -1,
      employmentType: 'gig',
      workMode: 'moon',
      location: '',
      applicationDeadline: '2026-02-30',
      status: 'archived',
    });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(ADMIN_MESSAGES.INVALID_INPUT);
    expect(fieldErrors(response.body)).toEqual({
      title: JM.TITLE_LENGTH,
      headline: JM.HEADLINE_LENGTH,
      requirements: JM.LIST_COUNT,
      responsibilities: JM.LIST_COUNT,
      experienceMinYears: JM.EXPERIENCE_MIN,
      employmentType: JM.EMPLOYMENT_TYPE,
      workMode: JM.WORK_MODE,
      location: JM.LOCATION_LENGTH,
      applicationDeadline: JM.DEADLINE_INVALID,
      status: JM.STATUS_INVALID,
    });
  });

  it('rejects a maximum below the minimum', async () => {
    const response = await admin('post', '/create_job_opening').send(
      validOpeningPayload({ experienceMinYears: 3, experienceMaxYears: 1 })
    );
    expect(fieldErrors(response.body)).toEqual({ experienceMaxYears: JM.EXPERIENCE_MAX });
  });

  it('refuses to publish with a past deadline but allows it as a draft', async () => {
    const pastDeadline = { applicationDeadline: dayFromToday(-1) };
    const published = await admin('post', '/create_job_opening').send(
      validOpeningPayload(pastDeadline)
    );
    expect(published.status).toBe(400);
    expect(fieldErrors(published.body)).toEqual({ applicationDeadline: JM.DEADLINE_PAST });
    const draft = await admin('post', '/create_job_opening').send(
      validOpeningPayload({ ...pastDeadline, status: 'draft' })
    );
    expect(draft.status).toBe(201);
  });
});

describe('PUT /admin/job-openings/update_job_opening/:id', () => {
  it('replaces the content but never the slug or status', async () => {
    const opening = await seedOpening(testDb.db);
    const response = await admin('put', `/update_job_opening/${opening.id}`).send(
      validOpeningPayload({ title: 'Senior QA Engineer', workMode: 'remote', status: 'draft' })
    );
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(JM.UPDATED);
    expect(response.body.data.opening).toMatchObject({
      slug: 'qa-engineer',
      title: 'Senior QA Engineer',
      workMode: 'remote',
      status: 'published',
    });
  });

  it('refuses a past deadline while published', async () => {
    const opening = await seedOpening(testDb.db);
    const response = await admin('put', `/update_job_opening/${opening.id}`).send(
      validOpeningPayload({ applicationDeadline: dayFromToday(-1) })
    );
    expect(fieldErrors(response.body)).toEqual({ applicationDeadline: JM.DEADLINE_PAST });
  });

  it('answers 404 for an unknown or malformed id', async () => {
    expect((await admin('put', '/update_job_opening/999').send(validOpeningPayload())).status).toBe(
      404
    );
    expect((await admin('get', '/get_job_opening/abc')).status).toBe(404);
  });
});

describe('PATCH /admin/job-openings/change_job_opening_status/:id', () => {
  const setStatus = (id: number, status: string) =>
    admin('patch', `/change_job_opening_status/${id}`).send({ status });

  it('publishes, closes and reopens, keeping the first publish time', async () => {
    const opening = await seedOpening(testDb.db, { status: 'draft' });
    const published = await setStatus(opening.id, 'published');
    expect(published.status).toBe(200);
    const firstPublishedAt = published.body.data.opening.publishedAt;
    expect(firstPublishedAt).toEqual(expect.any(String));

    expect((await setStatus(opening.id, 'closed')).body.data.opening.status).toBe('closed');
    const reopened = await setStatus(opening.id, 'published');
    expect(reopened.body.data.opening.publishedAt).toBe(firstPublishedAt);
  });

  it('answers 409 when the status is unchanged', async () => {
    const opening = await seedOpening(testDb.db);
    const response = await setStatus(opening.id, 'published');
    expect(response.status).toBe(409);
    expect(response.body.message).toBe(JM.STATUS_UNCHANGED);
  });

  it('refuses to reopen an opening whose deadline has passed', async () => {
    const opening = await seedOpening(testDb.db, {
      status: 'closed',
      applicationDeadline: dayFromToday(3),
    });
    await testDb.db
      .update(jobOpenings)
      .set({ applicationDeadline: dayFromToday(-1) })
      .where(eq(jobOpenings.id, opening.id));
    const response = await setStatus(opening.id, 'published');
    expect(fieldErrors(response.body)).toEqual({ applicationDeadline: JM.DEADLINE_PAST });
  });

  it('rejects an unknown status', async () => {
    const opening = await seedOpening(testDb.db);
    expect(fieldErrors((await setStatus(opening.id, 'archived')).body)).toEqual({
      status: JM.STATUS_INVALID,
    });
  });
});

describe('GET /admin/job-openings/list_job_openings', () => {
  it('lists every opening with its application count and whether it has expired', async () => {
    await seedOpening(testDb.db, { title: 'Applied Role' });
    const expired = await seedOpening(testDb.db, { title: 'Expired Role' });
    await apply('applied-role');
    await apply('applied-role');
    await expireOpening(testDb.db, expired.id);

    const { items } = (await admin('get', '/list_job_openings')).body.data;
    expect(
      items.map((item: { slug: string; applicationCount: number; isExpired: boolean }) => [
        item.slug,
        item.applicationCount,
        item.isExpired,
      ])
    ).toEqual([
      ['expired-role', 0, true],
      ['applied-role', 2, false],
    ]);
  });
});

describe('DELETE /admin/job-openings/delete_job_opening/:id', () => {
  it('deletes an opening nobody has applied to', async () => {
    const opening = await seedOpening(testDb.db, { status: 'draft' });
    const response = await admin('delete', `/delete_job_opening/${opening.id}`);
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(JM.DELETED);
    expect(await testDb.db.select().from(jobOpenings)).toHaveLength(0);
  });

  it('refuses when there are applications (close it instead)', async () => {
    const opening = await seedOpening(testDb.db);
    await apply('qa-engineer');
    const response = await admin('delete', `/delete_job_opening/${opening.id}`);
    expect(response.status).toBe(409);
    expect(response.body.message).toBe(JM.HAS_APPLICATIONS);
  });

  it('answers 404 for an unknown id', async () => {
    expect((await admin('delete', '/delete_job_opening/999')).status).toBe(404);
  });
});

describe('careers role filter (dashboard)', () => {
  it('offers every opening slug and every role applied for, plus general', async () => {
    await seedOpening(testDb.db, { title: 'Backend Intern' });
    await testDb.client.exec(`
      insert into website.job_applications
        (full_name, email, country_code, phone_number, job_slug, job_title, resume_file_name,
         resume_mime_type, resume_size_bytes, resume_data, consent_at, source_page)
      values ('Ann Lee', 'ann@example.com', '+91', '9876543210', 'qa-engineer', 'QA Engineer',
              'cv.pdf', 'application/pdf', 5, '\\x255044462d', now(), '/careers');
    `);
    const response = await request(app())
      .get(`${ADMIN_API}/dashboard/get_dashboard_summary`)
      .set('Cookie', adminCookie);
    const careers = response.body.data.types.find(
      (type: { path: string }) => type.path === 'job-applications'
    );
    expect(careers.category.values).toEqual(['backend-intern', 'general', 'qa-engineer']);
  });
});
