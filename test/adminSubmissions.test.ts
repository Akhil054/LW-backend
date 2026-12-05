import request from 'supertest';
import { ADMIN_MESSAGES } from '../src/constants/messages.constants.js';
import { createContactEnquiryService } from '../src/modules/contact-enquiries/contact-enquiries.service.js';
import { validateContactEnquiry } from '../src/modules/contact-enquiries/contact-enquiries.validator.js';
import { createDemoRequestService } from '../src/modules/demo-requests/demo-requests.service.js';
import { validateDemoRequest } from '../src/modules/demo-requests/demo-requests.validator.js';
import { createJobApplicationService } from '../src/modules/job-applications/job-applications.service.js';
import { validateJobApplication } from '../src/modules/job-applications/job-applications.validator.js';
import {
  ADMIN_API,
  ADMIN_ORIGIN,
  createAdminApp,
  createAdminUser,
  signIn,
} from './helpers/admin.js';
import {
  SAMPLE_FILES,
  validContactPayload,
  validDemoPayload,
  validJobApplicationPayload,
} from './helpers/payloads.js';
import { createTestDatabase, resetDatabase, type TestDatabase } from './helpers/testDatabase.js';

let testDb: TestDatabase;
let cookie: string;
const app = () => createAdminApp(testDb.db);
const get = (path: string) => request(app()).get(`${ADMIN_API}${path}`).set('Cookie', cookie);
const patchStatus = (path: string, body: object) =>
  request(app())
    .patch(`${ADMIN_API}${path}`)
    .set('Origin', ADMIN_ORIGIN)
    .set('Cookie', cookie)
    .send(body);

const meta = { ipHash: 'hash', userAgent: null, receivedAt: new Date() };
const valid = <T>(result: { ok: true; data: T } | { ok: false }) => {
  if (!result.ok) throw new Error('fixture is invalid');
  return result.data;
};
const seedDemo = (overrides: object = {}) =>
  createDemoRequestService(testDb.db).createDemoRequest(
    valid(validateDemoRequest({ ...validDemoPayload(), ...overrides })),
    meta
  );
const seedContact = (overrides: object = {}) =>
  createContactEnquiryService(testDb.db).createContactEnquiry(
    valid(validateContactEnquiry({ ...validContactPayload(), ...overrides })),
    meta
  );

beforeAll(async () => {
  testDb = await createTestDatabase();
  await createAdminUser(testDb.db, 'ADMIN');
  cookie = await signIn(app(), 'admin@example.com');
});
beforeEach(async () => {
  await resetDatabase(testDb.client);
  await seedDemo({ fullName: 'Asha Rao', workEmail: 'asha@acme.com', productSlug: 'cloud-devops' });
  await seedDemo({ fullName: 'Bala Iyer', workEmail: 'bala@zen.io', companyName: '=SUM(1+1)' });
  await seedDemo({ fullName: 'Chitra Das', workEmail: 'chitra@acme.com', productSlug: 'not-sure' });
});
afterAll(async () => {
  await testDb.close();
});

describe('GET /admin/{type} (list)', () => {
  it('paginates, newest first by default', async () => {
    const response = await get('/demo-requests/list_demo_requests?pageSize=2');
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(response.body.data.items.map((item: { fullName: string }) => item.fullName)).toEqual([
      'Chitra Das',
      'Bala Iyer',
    ]);
    expect(response.body.data.items[0]).toEqual({
      id: 3,
      referenceNo: 'LW-DR-0003',
      fullName: 'Chitra Das',
      email: 'chitra@acme.com',
      company: 'Example Pvt Ltd',
      category: 'not-sure',
      status: 'new',
      createdAt: expect.any(String),
    });
    const page2 = await get('/demo-requests/list_demo_requests?pageSize=2&page=2&sort=fullName');
    expect(page2.body.data.items.map((item: { fullName: string }) => item.fullName)).toEqual([
      'Chitra Das',
    ]);
  });

  it('searches name, email, company and reference; filters by status, interest and dates', async () => {
    const names = async (query: string) =>
      (await get(`/demo-requests/list_demo_requests?${query}`)).body.data.items.map(
        (item: { fullName: string }) => item.fullName
      );
    expect(await names('search=ACME')).toEqual(['Chitra Das', 'Asha Rao']);
    expect(await names('search=lw-dr-0002')).toEqual(['Bala Iyer']);
    expect(await names('search=%25')).toEqual([]);
    expect(await names('productSlug=cloud-devops')).toEqual(['Asha Rao']);
    expect(await names('search=cloud devops')).toEqual(['Asha Rao']);
    expect(await names('search=not%20sure')).toEqual(['Chitra Das']);
    expect(await names('search=98765')).toHaveLength(3);
    const today = new Date().toISOString().slice(0, 10);
    expect(await names(`from=${today}&to=${today}`)).toHaveLength(3);
    expect(await names('to=2000-01-01')).toEqual([]);
    await patchStatus('/demo-requests/change_demo_request_status/1', { status: 'rejected' });
    expect(await names('status=rejected')).toEqual(['Asha Rao']);
  });

  it('rejects invalid query values with field errors', async () => {
    const response = await get(
      '/demo-requests/list_demo_requests?pageSize=51&status=unknown&from=2026-13-01'
    );
    expect(response.status).toBe(400);
    expect(response.body.errors.map((error: { field: string }) => error.field)).toEqual([
      'pageSize',
      'status',
      'from',
    ]);
  });
});

describe('GET /admin/{type}/:id (detail)', () => {
  it('returns every submitted field (no IP hash, user agent or source page) with empty histories', async () => {
    const response = await get('/demo-requests/get_demo_request/1');
    expect(response.status).toBe(200);
    expect(response.body.data.submission).toMatchObject({
      referenceNo: 'LW-DR-0001',
      fullName: 'Asha Rao',
      countryCode: '+91',
      phoneNumber: '9876543210',
      businessRequirements: expect.any(String),
    });
    for (const hidden of ['ipHash', 'userAgent', 'sourcePage']) {
      expect(response.body.data.submission).not.toHaveProperty(hidden);
    }
    expect(response.body.data).toMatchObject({ replies: [], statusHistory: [] });
  });

  it('is 404 for an unknown or malformed id', async () => {
    expect((await get('/demo-requests/get_demo_request/999')).status).toBe(404);
    expect((await get('/demo-requests/get_demo_request/abc')).status).toBe(404);
  });
});

describe('PATCH /admin/{type}/:id/status', () => {
  it('changes the status, sets updated_by and records the history with the note', async () => {
    const response = await patchStatus('/demo-requests/change_demo_request_status/1', {
      status: 'closed',
      note: ' Demo done ',
    });
    expect(response.status).toBe(200);
    const detail = (await get('/demo-requests/get_demo_request/1')).body.data;
    expect(detail.submission).toMatchObject({ status: 'closed', updatedBy: 1 });
    expect(detail.statusHistory).toEqual([
      {
        id: 1,
        fromStatus: 'new',
        toStatus: 'closed',
        note: 'Demo done',
        changedByName: 'ADMIN User',
        createdAt: expect.any(String),
      },
    ]);
  });

  it('only accepts the statuses of that form', async () => {
    await seedContact();
    const response = await patchStatus('/contact-enquiries/change_contact_enquiry_status/1', {
      status: 'rejected',
    });
    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'status', message: ADMIN_MESSAGES.STATUS_INVALID },
    ]);
    expect(
      (
        await patchStatus('/contact-enquiries/change_contact_enquiry_status/1', {
          status: 'contacted',
        })
      ).status
    ).toBe(200);
  });

  it('is 409 when the status does not change and 404 for an unknown id', async () => {
    expect(
      (await patchStatus('/demo-requests/change_demo_request_status/1', { status: 'new' })).status
    ).toBe(409);
    expect(
      (await patchStatus('/demo-requests/change_demo_request_status/99', { status: 'closed' }))
        .status
    ).toBe(404);
  });
});

describe('GET /admin/dashboard/summary', () => {
  it('counts every status per form and lists the latest submissions', async () => {
    await patchStatus('/demo-requests/change_demo_request_status/2', { status: 'contacted' });
    const { types } = (await get('/dashboard/get_dashboard_summary')).body.data;
    expect(types.map((type: { path: string }) => type.path)).toEqual([
      'demo-requests',
      'contact-enquiries',
      'job-applications',
    ]);
    expect(types[0]).toMatchObject({
      statuses: ['new', 'contacted', 'closed', 'rejected'],
      category: {
        param: 'productSlug',
        label: 'Interest',
        values: expect.arrayContaining(['not-sure']),
      },
      total: 3,
      counts: { new: 2, contacted: 1, closed: 0, rejected: 0 },
    });
    expect(types[0].latest).toHaveLength(3);
    expect(types[1]).toMatchObject({ total: 0, counts: { new: 0, contacted: 0, closed: 0 } });
  });
});

describe('unread counts (sidebar)', () => {
  const unread = async () =>
    Object.fromEntries(
      (await get('/dashboard/get_dashboard_summary')).body.data.types.map(
        (type: { path: string; unread: number }) => [type.path, type.unread]
      )
    );
  const markSeen = (path: string) =>
    request(app()).post(`${ADMIN_API}${path}`).set('Origin', ADMIN_ORIGIN).set('Cookie', cookie);

  it('counts submissions received since the admin last opened the list', async () => {
    expect((await unread())['demo-requests']).toBe(3);
    expect((await markSeen('/demo-requests/mark_demo_requests_seen')).status).toBe(200);
    expect((await unread())['demo-requests']).toBe(0);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await seedDemo({ fullName: 'Dev Shah', workEmail: 'dev@new.io' });
    expect(await unread()).toEqual({
      'demo-requests': 1,
      'contact-enquiries': 0,
      'job-applications': 0,
    });
  });
});

describe('GET /admin/{type}/export.csv', () => {
  it('exports the filtered rows, quoted, with formulas defused', async () => {
    const response = await get('/demo-requests/export_demo_requests_csv?search=zen.io');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(response.headers['content-disposition']).toMatch(
      /^attachment; filename="demo-requests-/
    );
    const [header, row, end] = response.text.replace('﻿', '').split('\r\n');
    expect(header).toBe(
      '"Reference","Name","Email","Country code","Phone","Company","Interest","Status","Received"'
    );
    expect(row).toMatch(
      /^"LW-DR-0002","Bala Iyer","bala@zen.io","'\+91","9876543210","'=SUM\(1\+1\)",/
    );
    expect(end).toBe('');
  });
});

describe('GET /admin/job-applications/:id/resume', () => {
  it('streams the stored file as a download', async () => {
    await createJobApplicationService(testDb.db).createJobApplication(
      { ...valid(validateJobApplication(validJobApplicationPayload())), role: null },
      meta
    );
    const response = await get('/job-applications/download_resume/1').buffer(true);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toBe(
      `attachment; filename="Ravi_Kumar_CV.pdf"; filename*=UTF-8''Ravi_Kumar_CV.pdf`
    );
    expect(response.headers['cache-control']).toBe('no-store');
    expect(Buffer.from(response.body as Buffer).equals(SAMPLE_FILES.pdf)).toBe(true);
    expect(
      (await get('/job-applications/get_job_application/1')).body.data.submission
    ).not.toHaveProperty('resumeData');
  });
});
