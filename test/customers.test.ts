import request from 'supertest';
import { CUSTOMER_LIMITS } from '../src/constants/customer.constants.js';
import { ADMIN_MESSAGES, CUSTOMER_MESSAGES as CM } from '../src/constants/messages.constants.js';
import { slugFromName } from '../src/modules/customers/customers.service.js';
import {
  ADMIN_API,
  ADMIN_ORIGIN,
  createAdminApp,
  createAdminUser,
  signIn,
} from './helpers/admin.js';
import { LOGO_FILES, logoBody, validCustomerPayload } from './helpers/customers.js';
import { createTestDatabase, type TestDatabase } from './helpers/testDatabase.js';

let testDb: TestDatabase;
let adminCookie: string;
let viewerCookie: string;

const SEEDED_SLUGS = ['steedgo', 'urbannest', 'retailconnect', 'smartfleet', 'bizflow'];

const app = () => createAdminApp(testDb.db);
const admin = (
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
  cookie = adminCookie
) => {
  const agent = request(app());
  return agent[method](`${ADMIN_API}/customers${path}`)
    .set('Origin', ADMIN_ORIGIN)
    .set('Cookie', cookie);
};
const publicList = () => request(app()).get('/api/v1/customers/list_published_customers');
const publicLogo = (slug: string) =>
  request(app()).get(`/api/v1/customers/get_customer_logo/${slug}`);
const fieldErrors = (body: { errors?: { field: string; message: string }[] }) =>
  Object.fromEntries((body.errors ?? []).map((error) => [error.field, error.message]));

/** Creates a customer through the API and returns it. */
const createCustomer = async (overrides: Record<string, unknown> = {}) => {
  const response = await admin('post', '/create_customer').send(validCustomerPayload(overrides));
  expect(response.status).toBe(201);
  return response.body.data.customer as { id: number; slug: string } & Record<string, unknown>;
};

beforeAll(async () => {
  testDb = await createTestDatabase();
  await createAdminUser(testDb.db, 'ADMIN');
  await createAdminUser(testDb.db, 'VIEWER');
  adminCookie = await signIn(app(), 'admin@example.com');
  viewerCookie = await signIn(app(), 'viewer@example.com');
});
// Keeps the five seeded customers (migration 0007); removes everything a test created.
beforeEach(async () => {
  await testDb.client.exec('delete from website.customers where created_by is not null');
});
afterAll(async () => {
  await testDb.close();
});

describe('slugs', () => {
  it.each([
    ['UrbanNest', 'urbannest'],
    ['Acme Logistics', 'acme-logistics'],
    ['  Café & Co. ', 'cafe-co'],
    ['+++', 'customer'],
  ])('%j → %s', (name, slug) => {
    expect(slugFromName(name)).toBe(slug);
  });
});

describe('GET /api/v1/customers/list_published_customers (website)', () => {
  it('lists the published customers in display order, with their case studies', async () => {
    const response = await publicList();
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=60');
    const items = response.body.data.items as Record<string, unknown>[];
    expect(items.map((item) => item.slug)).toEqual(SEEDED_SLUGS);
    expect(Object.keys(items[0]!).sort()).toEqual(
      [
        'challenge',
        'delivered',
        'industry',
        'logoVersion',
        'name',
        'outcome',
        'productSlug',
        'results',
        'slug',
        'summary',
      ].sort()
    );
    expect(items[0]).toMatchObject({ name: 'SteedGo', logoVersion: expect.any(String) });
    expect(items.find((item) => item.slug === 'smartfleet')?.logoVersion).toBeNull();
  });

  it('leaves out drafts and hidden customers', async () => {
    const draft = await createCustomer();
    const hidden = await createCustomer({ name: 'Hidden Co', status: 'published' });
    await admin('patch', `/change_customer_status/${hidden.id}`).send({ status: 'hidden' });
    const slugs = (await publicList()).body.data.items.map((item: { slug: string }) => item.slug);
    expect(slugs).not.toContain(draft.slug);
    expect(slugs).not.toContain(hidden.slug);
  });
});

describe('GET /api/v1/customers/get_customer_logo/:slug (website)', () => {
  it('sends a published logo as an image the browser may cache', async () => {
    const response = await publicLogo('steedgo');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('image/png');
    expect(response.headers['cache-control']).toBe('public, max-age=86400');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(response.body).subarray(1, 4).toString()).toBe('PNG');
  });

  it('answers 404 for a customer without a logo, an unknown slug or a draft', async () => {
    const draft = await createCustomer();
    await admin('put', `/upload_customer_logo/${draft.id}`).send(logoBody(LOGO_FILES.png));
    for (const slug of ['smartfleet', 'nobody', draft.slug]) {
      const response = await publicLogo(slug);
      expect(response.status).toBe(404);
      expect(response.headers['cache-control']).toBeUndefined();
    }
  });
});

describe('admin access', () => {
  it('requires a signed-in admin', async () => {
    const response = await request(app())
      .get(`${ADMIN_API}/customers/list_customers`)
      .set('Origin', ADMIN_ORIGIN);
    expect(response.status).toBe(401);
  });

  it('lets a viewer read but not change anything', async () => {
    expect((await admin('get', '/list_customers', viewerCookie)).status).toBe(200);
    expect((await admin('get', '/get_customer_logo/1', viewerCookie)).status).toBe(200);
    const writes = [
      admin('post', '/create_customer', viewerCookie).send(validCustomerPayload()),
      admin('put', '/update_customer/1', viewerCookie).send(validCustomerPayload()),
      admin('patch', '/change_customer_status/1', viewerCookie).send({ status: 'hidden' }),
      admin('put', '/upload_customer_logo/1', viewerCookie).send(logoBody(LOGO_FILES.png)),
      admin('delete', '/remove_customer_logo/1', viewerCookie),
      admin('delete', '/delete_customer/1', viewerCookie),
    ];
    for (const response of await Promise.all(writes)) expect(response.status).toBe(403);
  });
});

describe('list_customers and get_customer', () => {
  it('lists every customer without the logo bytes', async () => {
    await createCustomer();
    const response = await admin('get', '/list_customers');
    expect(response.status).toBe(200);
    const items = response.body.data.items as Record<string, unknown>[];
    expect(items.map((item) => item.slug)).toEqual([...SEEDED_SLUGS, 'acme-logistics']);
    expect(items[0]).not.toHaveProperty('logoData');
    expect(items[0]).toMatchObject({
      logoMimeType: 'image/png',
      logoSizeBytes: expect.any(Number),
    });
  });

  it('returns one customer, or 404 for an unknown or malformed id', async () => {
    const created = await createCustomer();
    const response = await admin('get', `/get_customer/${created.id}`);
    expect(response.body.data.customer).toMatchObject({ id: created.id, name: 'Acme Logistics' });
    expect((await admin('get', '/get_customer/999999')).status).toBe(404);
    expect((await admin('get', '/get_customer/abc')).status).toBe(404);
  });
});

describe('create_customer', () => {
  it('creates a draft with a slug from the name, placed after the last customer', async () => {
    const response = await admin('post', '/create_customer').send(validCustomerPayload());
    expect(response.status).toBe(201);
    expect(response.body.message).toBe(CM.CREATED);
    expect(response.body.data.customer).toMatchObject({
      slug: 'acme-logistics',
      status: 'draft',
      publishedAt: null,
      displayOrder: 60,
      logoVersion: null,
    });
  });

  it('publishes straight away when asked, and keeps a given display order', async () => {
    const created = await createCustomer({ status: 'published', displayOrder: 5 });
    expect(created).toMatchObject({ status: 'published', displayOrder: 5 });
    expect(created.publishedAt).not.toBeNull();
    const slugs = (await publicList()).body.data.items.map((item: { slug: string }) => item.slug);
    expect(slugs[0]).toBe('acme-logistics');
  });

  it('gives a second customer with the same name the next free slug', async () => {
    await createCustomer();
    expect((await createCustomer()).slug).toBe('acme-logistics-2');
    expect((await createCustomer({ name: 'SteedGo' })).slug).toBe('steedgo-2');
  });

  it('trims text and drops blank list rows', async () => {
    const created = await createCustomer({
      name: '  Acme Logistics ',
      challenge: ['  First paragraph. ', '', '   '],
      delivered: ['A board', ' '],
    });
    expect(created).toMatchObject({
      name: 'Acme Logistics',
      challenge: ['First paragraph.'],
      delivered: ['A board'],
    });
  });

  it('reports every invalid field', async () => {
    const response = await admin('post', '/create_customer').send(
      validCustomerPayload({
        name: 'A',
        industry: '',
        productSlug: 'cloud-devops',
        outcome: 'Short',
        summary: 'Short',
        challenge: [' '],
        delivered: ['x'.repeat(CUSTOMER_LIMITS.DELIVERED_ITEM_MAX + 1)],
        results: [{ title: 'T', description: 'D', icon: 'rocket' }],
        displayOrder: 1000,
        status: 'archived',
      })
    );
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(ADMIN_MESSAGES.INVALID_INPUT);
    expect(fieldErrors(response.body)).toEqual({
      name: CM.NAME_LENGTH,
      industry: CM.INDUSTRY_LENGTH,
      productSlug: CM.PRODUCT_INVALID,
      outcome: CM.OUTCOME_LENGTH,
      summary: CM.SUMMARY_LENGTH,
      challenge: CM.CHALLENGE_COUNT,
      delivered: CM.DELIVERED_ITEM_LENGTH,
      results: CM.RESULT_ICON_INVALID,
      displayOrder: CM.DISPLAY_ORDER_INVALID,
      status: CM.STATUS_INVALID,
    });
  });

  it('refuses no results and too many results', async () => {
    const result = { title: 'T', description: 'D', icon: 'eye' };
    for (const results of [[], Array(CUSTOMER_LIMITS.RESULTS_MAX + 1).fill(result)]) {
      const response = await admin('post', '/create_customer').send(
        validCustomerPayload({ results })
      );
      expect(fieldErrors(response.body)).toEqual({ results: CM.RESULTS_COUNT });
    }
  });
});

describe('update_customer', () => {
  it('replaces the content; the slug, status and display order stay unless given', async () => {
    const created = await createCustomer({ displayOrder: 7 });
    const response = await admin('put', `/update_customer/${created.id}`).send(
      validCustomerPayload({ name: 'Acme Freight', outcome: 'Dispatch on one screen, faster.' })
    );
    expect(response.status).toBe(200);
    expect(response.body.data.customer).toMatchObject({
      slug: 'acme-logistics',
      name: 'Acme Freight',
      outcome: 'Dispatch on one screen, faster.',
      status: 'draft',
      displayOrder: 7,
    });
    const reordered = await admin('put', `/update_customer/${created.id}`).send(
      validCustomerPayload({ displayOrder: 3 })
    );
    expect(reordered.body.data.customer.displayOrder).toBe(3);
  });

  it('answers 404 for an unknown customer and 400 for invalid content', async () => {
    expect(
      (await admin('put', '/update_customer/999999').send(validCustomerPayload())).status
    ).toBe(404);
    const created = await createCustomer();
    const response = await admin('put', `/update_customer/${created.id}`).send({});
    expect(response.status).toBe(400);
  });
});

describe('change_customer_status', () => {
  it('publishes, hides and keeps the first publish time', async () => {
    const created = await createCustomer();
    const published = await admin('patch', `/change_customer_status/${created.id}`).send({
      status: 'published',
    });
    expect(published.body.message).toBe(CM.STATUS_CHANGED);
    const firstPublishedAt = published.body.data.customer.publishedAt;
    expect(firstPublishedAt).not.toBeNull();

    const hidden = await admin('patch', `/change_customer_status/${created.id}`).send({
      status: 'hidden',
    });
    expect(hidden.body.data.customer).toMatchObject({
      status: 'hidden',
      publishedAt: firstPublishedAt,
    });
  });

  it('answers 409 when the status is unchanged and 400 for an unknown one', async () => {
    const created = await createCustomer();
    const same = await admin('patch', `/change_customer_status/${created.id}`).send({
      status: 'draft',
    });
    expect(same.status).toBe(409);
    expect(same.body.message).toBe(CM.STATUS_UNCHANGED);
    const unknown = await admin('patch', `/change_customer_status/${created.id}`).send({
      status: 'archived',
    });
    expect(fieldErrors(unknown.body)).toEqual({ status: CM.STATUS_INVALID });
  });
});

describe('upload_customer_logo, get_customer_logo and remove_customer_logo', () => {
  it.each([
    ['PNG', LOGO_FILES.png, 'image/png'],
    ['JPEG', LOGO_FILES.jpeg, 'image/jpeg'],
    ['WebP', LOGO_FILES.webp, 'image/webp'],
  ])('stores a %s logo with the type read from its content', async (_label, file, mimeType) => {
    const created = await createCustomer();
    const response = await admin('put', `/upload_customer_logo/${created.id}`).send(logoBody(file));
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(CM.LOGO_UPLOADED);
    expect(response.body.data.customer).toMatchObject({
      logoMimeType: mimeType,
      logoSizeBytes: file.length,
      logoVersion: expect.any(String),
    });
    const preview = await admin('get', `/get_customer_logo/${created.id}`);
    expect(preview.status).toBe(200);
    expect(preview.headers['content-type']).toBe(mimeType);
    expect(Buffer.from(preview.body).equals(file)).toBe(true);
  });

  it.each([
    ['an SVG', logoBody(LOGO_FILES.svg), CM.LOGO_TYPE],
    ['a GIF', logoBody(LOGO_FILES.gif), CM.LOGO_TYPE],
    ['text that is not Base64', { contentBase64: 'not base64!' }, CM.LOGO_REQUIRED],
    ['an empty file', { contentBase64: '' }, CM.LOGO_REQUIRED],
    [
      'a file over the size limit',
      logoBody(Buffer.concat([LOGO_FILES.png, Buffer.alloc(CUSTOMER_LIMITS.LOGO_MAX_BYTES)])),
      CM.LOGO_TOO_LARGE,
    ],
  ])('refuses %s', async (_label, body, message) => {
    const created = await createCustomer();
    const response = await admin('put', `/upload_customer_logo/${created.id}`).send(body);
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body)).toEqual({ contentBase64: message });
  });

  it('refuses a body over 1 MB with 413', async () => {
    const created = await createCustomer();
    const response = await admin('put', `/upload_customer_logo/${created.id}`).send(
      logoBody(Buffer.alloc(1024 * 1024))
    );
    expect(response.status).toBe(413);
  });

  it('keeps the 64 KB limit on the other admin endpoints', async () => {
    const response = await admin('post', '/create_customer').send(
      validCustomerPayload({ summary: 'x'.repeat(70 * 1024) })
    );
    expect(response.status).toBe(413);
  });

  it('changes the logo version when the logo is replaced, and removes it', async () => {
    const created = await createCustomer();
    const first = await admin('put', `/upload_customer_logo/${created.id}`).send(
      logoBody(LOGO_FILES.png)
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await admin('put', `/upload_customer_logo/${created.id}`).send(
      logoBody(LOGO_FILES.jpeg)
    );
    expect(second.body.data.customer.logoVersion).not.toBe(first.body.data.customer.logoVersion);

    const removed = await admin('delete', `/remove_customer_logo/${created.id}`);
    expect(removed.body.message).toBe(CM.LOGO_REMOVED);
    expect(removed.body.data.customer).toMatchObject({
      logoMimeType: null,
      logoSizeBytes: null,
      logoVersion: null,
    });
    const preview = await admin('get', `/get_customer_logo/${created.id}`);
    expect(preview.status).toBe(404);
    expect(preview.body.message).toBe(CM.LOGO_NOT_FOUND);
  });

  it('answers 404 for an unknown customer', async () => {
    expect(
      (await admin('put', '/upload_customer_logo/999999').send(logoBody(LOGO_FILES.png))).status
    ).toBe(404);
    expect((await admin('delete', '/remove_customer_logo/999999')).status).toBe(404);
  });
});

describe('delete_customer', () => {
  it('refuses to delete a customer that is on the website', async () => {
    const response = await admin('delete', '/delete_customer/1');
    expect(response.status).toBe(409);
    expect(response.body.message).toBe(CM.PUBLISHED_CANNOT_DELETE);
  });

  it('deletes a draft or hidden customer', async () => {
    const draft = await createCustomer();
    const hidden = await createCustomer({ name: 'Hidden Co', status: 'published' });
    await admin('patch', `/change_customer_status/${hidden.id}`).send({ status: 'hidden' });
    for (const id of [draft.id, hidden.id]) {
      const response = await admin('delete', `/delete_customer/${id}`);
      expect(response.status).toBe(200);
      expect(response.body.message).toBe(CM.DELETED);
      expect((await admin('get', `/get_customer/${id}`)).status).toBe(404);
    }
    expect((await admin('delete', '/delete_customer/999999')).status).toBe(404);
  });
});
