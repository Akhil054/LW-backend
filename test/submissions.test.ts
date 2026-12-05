import { eq } from 'drizzle-orm';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { VALIDATION_MESSAGES as M } from '../src/constants/messages.constants.js';
import { ENQUIRY_TYPE_VALUES } from '../src/constants/enquiry.constants.js';
import type { Database } from '../src/database/client.js';
import { contactEnquiries, demoRequests } from '../src/database/schema.js';
import { isoDateFromToday, validContactPayload, validDemoPayload } from './helpers/payloads.js';
import {
  createTestDatabase,
  resetDatabase,
  silentLogger,
  type TestDatabase,
} from './helpers/testDatabase.js';

const SALT = 'test-salt-0123456789abcdef';
let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await createTestDatabase();
});
beforeEach(async () => {
  await resetDatabase(testDb.client);
});
afterAll(async () => {
  await testDb.close();
});

const app = () => createApp({ db: testDb.db, logger: silentLogger, ipHashSalt: SALT });
const postDemo = (body: unknown) =>
  request(app())
    .post('/api/v1/demo-requests')
    .send(body as object);
const postContact = (body: unknown) =>
  request(app())
    .post('/api/v1/contact-enquiries')
    .send(body as object);
const demoRows = () => testDb.db.select().from(demoRequests);
const contactRows = () => testDb.db.select().from(contactEnquiries);
const fieldErrors = (body: { errors?: { field: string; message: string }[] }) =>
  Object.fromEntries((body.errors ?? []).map((error) => [error.field, error.message]));

describe('POST /api/v1/demo-requests', () => {
  it('saves a valid request and returns the receipt the website expects', async () => {
    const response = await postDemo(validDemoPayload()).set('User-Agent', 'vitest-agent');

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      message: 'Demo request received.',
      data: {
        id: '1',
        referenceNo: 'LW-DR-0001',
        createdAt: expect.any(String),
        duplicate: false,
      },
    });
    expect(new Date(response.body.data.createdAt).toISOString()).toBe(response.body.data.createdAt);

    const [row] = await demoRows();
    expect(row).toMatchObject({
      referenceNo: 'LW-DR-0001',
      fullName: 'Ravi Kumar',
      workEmail: 'ravi.kumar@example.com',
      phoneNumber: '9876543210',
      productSlug: 'mobility-management-platform',
      businessRequirements: 'Fleet bookings across three hubs.',
      additionalComments: 'Mornings work best for us.',
      sourcePage: '/request-a-demo',
      status: 'new',
      userAgent: 'vitest-agent',
    });
    expect(row?.consentAt).toBeInstanceOf(Date);
    expect(row?.ipHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('numbers references sequentially', async () => {
    await postDemo(validDemoPayload());
    const second = await postDemo({ ...validDemoPayload(), workEmail: 'priya@example.com' });
    expect(second.body.data.referenceNo).toBe('LW-DR-0002');
  });

  it('stores omitted or empty optional fields as null', async () => {
    const {
      preferredDate: _p,
      additionalComments: _a,
      phoneNumber: _n,
      countryCode: _c,
      ...rest
    } = validDemoPayload();
    const response = await postDemo({ ...rest, businessRequirements: '   ' });
    expect(response.status).toBe(201);
    const [row] = await demoRows();
    expect(row).toMatchObject({
      preferredDate: null,
      businessRequirements: null,
      additionalComments: null,
      countryCode: null,
      phoneNumber: null,
    });
  });

  it('treats the contact number as optional and ignores a country code without a number', async () => {
    const response = await postDemo({ ...validDemoPayload(), countryCode: '+91', phoneNumber: '' });
    expect(response.status).toBe(201);
    const [row] = await demoRows();
    expect(row).toMatchObject({ countryCode: null, phoneNumber: null });
  });

  it('requires a valid country code when a number is given', async () => {
    const response = await postDemo({ ...validDemoPayload(), countryCode: '' });
    expect(fieldErrors(response.body).countryCode).toBe(M.COUNTRY_CODE_REQUIRED);
  });

  it('accepts services and "not-sure" as the interest', async () => {
    for (const productSlug of ['cloud-devops', 'not-sure']) {
      const response = await postDemo({ ...validDemoPayload(), productSlug });
      expect(response.status).toBe(201);
    }
  });

  it('normalises phone formatting the same way as the website', async () => {
    await postDemo({ ...validDemoPayload(), phoneNumber: '98765 43210' });
    const [row] = await demoRows();
    expect(row?.phoneNumber).toBe('9876543210');
  });

  it('rejects an empty body with one message per required field and saves nothing', async () => {
    const response = await postDemo({});
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Please correct the highlighted fields.');
    expect(fieldErrors(response.body)).toMatchObject({
      fullName: M.NAME_REQUIRED,
      workEmail: M.BUSINESS_EMAIL_REQUIRED,
      companyName: M.COMPANY_REQUIRED,
      productSlug: M.INTEREST_REQUIRED,
      consent: M.CONSENT_REQUIRED,
    });
    expect(fieldErrors(response.body)).not.toHaveProperty('phoneNumber');
    expect(await demoRows()).toHaveLength(0);
  });

  it.each([
    ['fullName', 'R', M.NAME_LENGTH],
    ['fullName', 'Ravi123', M.NAME_PATTERN],
    ['workEmail', 'not-an-email', M.EMAIL_INVALID],
    ['companyName', 'X', M.COMPANY_LENGTH],
    ['productSlug', 'leadpulse', M.INTEREST_REQUIRED],
    ['businessRequirements', 'x'.repeat(2001), M.BUSINESS_REQUIREMENTS_TOO_LONG],
    ['additionalComments', 'x'.repeat(1001), M.ADDITIONAL_COMMENTS_TOO_LONG],
    ['consent', false, M.CONSENT_REQUIRED],
    ['countryCode', '+7', M.COUNTRY_CODE_REQUIRED],
  ])('rejects %s = %j', async (field, value, message) => {
    const response = await postDemo({ ...validDemoPayload(), [field]: value });
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body)[field]).toBe(message);
  });

  it.each([
    ['+91', '12345', M.PHONE_INDIA],
    ['+91', '5876543210', M.PHONE_INDIA],
    ['+33', '12345', M.PHONE_INTL],
    ['+44', '1'.repeat(15), M.PHONE_INTL],
  ])('applies the %s phone rule to %s', async (countryCode, phoneNumber, message) => {
    const response = await postDemo({ ...validDemoPayload(), countryCode, phoneNumber });
    expect(fieldErrors(response.body).phoneNumber).toBe(message);
  });

  it('reports a phone error together with other field errors', async () => {
    const response = await postDemo({ ...validDemoPayload(), fullName: '', phoneNumber: '1' });
    expect(Object.keys(fieldErrors(response.body)).sort()).toEqual(['fullName', 'phoneNumber']);
  });

  it.each([
    [isoDateFromToday(-1), 201],
    [isoDateFromToday(0), 201],
    [isoDateFromToday(366), 201],
    [isoDateFromToday(-3), M.DATE_PAST],
    [isoDateFromToday(400), M.DATE_TOO_FAR],
    ['2027-02-30', M.DATE_INVALID],
    ['02/12/2027', M.DATE_INVALID],
  ])('preferredDate %s → %s', async (preferredDate, expected) => {
    const response = await postDemo({ ...validDemoPayload(), preferredDate });
    if (expected === 201) expect(response.status).toBe(201);
    else expect(fieldErrors(response.body).preferredDate).toBe(expected);
  });

  it('ignores unknown fields such as an injected status or id', async () => {
    const response = await postDemo({ ...validDemoPayload(), id: 999, status: 'closed' });
    expect(response.status).toBe(201);
    const [row] = await demoRows();
    expect(row).toMatchObject({ id: 1, status: 'new' });
  });

  it('returns a decoy 201 for bots that fill the honeypot and saves nothing', async () => {
    const response = await postDemo({ ...validDemoPayload(), website: 'https://spam.example' });
    expect(response.status).toBe(201);
    expect(response.body.data.referenceNo).toMatch(/^LW-DR-\d{4}$/);
    expect(await demoRows()).toHaveLength(0);
  });

  it('treats the honeypot before validation so bots never learn the rules', async () => {
    const response = await postDemo({ website: 'filled', fullName: '' });
    expect(response.status).toBe(201);
    expect(await demoRows()).toHaveLength(0);
  });

  it('rejects non-JSON requests with 415', async () => {
    const response = await request(app())
      .post('/api/v1/demo-requests')
      .type('form')
      .send('fullName=Ravi');
    expect(response.status).toBe(415);
    expect(response.body).toEqual({
      success: false,
      message: 'Requests must be sent as application/json.',
    });
  });

  it('rejects a JSON array body with field errors', async () => {
    const response = await postDemo([validDemoPayload()]);
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body).fullName).toBe(M.NAME_REQUIRED);
  });

  it('does not store an IP hash when no salt is configured', async () => {
    await request(createApp({ db: testDb.db, logger: silentLogger }))
      .post('/api/v1/demo-requests')
      .send(validDemoPayload());
    const [row] = await demoRows();
    expect(row?.ipHash).toBeNull();
  });

  it('returns a generic 500 without details when the database fails', async () => {
    const failingDb = {
      transaction: () => Promise.reject(new Error('relation does not exist')),
    } as unknown as Database;
    const response = await request(createApp({ db: failingDb, logger: silentLogger }))
      .post('/api/v1/demo-requests')
      .send(validDemoPayload());
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Something went wrong on our side. Please try again later.',
    });
  });
});

describe('Request a Demo duplicate prevention', () => {
  it('returns 200 with the earlier reference for the same email and product within 24 hours', async () => {
    const first = await postDemo(validDemoPayload());
    const again = await postDemo({ ...validDemoPayload(), workEmail: 'RAVI.KUMAR@example.com' });

    expect(again.status).toBe(200);
    expect(again.body).toEqual({
      success: true,
      message: 'We already have your request — our team will contact you shortly.',
      data: { ...first.body.data, duplicate: true },
    });
    expect(await demoRows()).toHaveLength(1);
  });

  it('accepts the same email for a different product or service', async () => {
    await postDemo(validDemoPayload());
    const other = await postDemo({ ...validDemoPayload(), productSlug: 'cloud-devops' });
    expect(other.status).toBe(201);
    expect(await demoRows()).toHaveLength(2);
  });

  it('accepts the same request again once the 24-hour window has passed', async () => {
    await postDemo(validDemoPayload());
    await testDb.client.exec(
      "update website.demo_requests set created_at = now() - interval '25 hours'"
    );
    const later = await postDemo(validDemoPayload());
    expect(later.status).toBe(201);
    expect(later.body.data.referenceNo).toBe('LW-DR-0002');
  });

  it('saves only one row when identical requests arrive at the same moment', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => postDemo(validDemoPayload()))
    );
    expect(responses.map((response) => response.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(responses.map((response) => response.body.data.referenceNo)).size).toBe(1);
    expect(await demoRows()).toHaveLength(1);
  });
});

describe('POST /api/v1/contact-enquiries', () => {
  it('saves a valid enquiry and returns LW-CE-0001', async () => {
    const response = await postContact(validContactPayload());
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      message: 'Enquiry received.',
      data: {
        id: '1',
        referenceNo: 'LW-CE-0001',
        createdAt: expect.any(String),
        duplicate: false,
      },
    });
    const [row] = await contactRows();
    expect(row).toMatchObject({
      fullName: 'Amélie Dubois',
      email: 'amelie@example.fr',
      countryCode: '+33',
      enquiryType: 'TECHNOLOGY_SERVICES',
      subject: 'Mobile app for our field team',
      sourcePage: '/contact-us',
      status: 'new',
    });
  });

  it('keeps demo and contact reference numbers independent', async () => {
    await postDemo(validDemoPayload());
    const response = await postContact(validContactPayload());
    expect(response.body.data.referenceNo).toBe('LW-CE-0001');
  });

  it('accepts all seven enquiry types', async () => {
    for (const enquiryType of ENQUIRY_TYPE_VALUES) {
      const response = await postContact({ ...validContactPayload(), enquiryType });
      expect(response.status, enquiryType).toBe(201);
    }
    expect(await contactRows()).toHaveLength(7);
  });

  it('treats company name as optional', async () => {
    const { companyName: _c, ...rest } = validContactPayload();
    const response = await postContact(rest);
    expect(response.status).toBe(201);
    const [row] = await contactRows();
    expect(row?.companyName).toBeNull();
  });

  it.each([
    ['enquiryType', 'SPAM', M.ENQUIRY_TYPE_REQUIRED],
    ['enquiryType', 'GENERAL', M.ENQUIRY_TYPE_REQUIRED],
    ['subject', '', M.SUBJECT_REQUIRED],
    ['subject', 'Hi', M.SUBJECT_LENGTH],
    ['subject', 'x'.repeat(151), M.SUBJECT_LENGTH],
    ['phoneNumber', '', M.PHONE_REQUIRED],
    ['message', '', M.MESSAGE_REQUIRED],
    ['message', 'Too short', M.CONTACT_MESSAGE_LENGTH],
    ['message', 'x'.repeat(2001), M.CONTACT_MESSAGE_LENGTH],
    ['email', '', M.EMAIL_REQUIRED],
    ['companyName', 'X', M.COMPANY_LENGTH],
    ['sourcePage', 'https://evil.example', M.SOURCE_PAGE_INVALID],
  ])('rejects %s = %j', async (field, value, message) => {
    const response = await postContact({ ...validContactPayload(), [field]: value });
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body)[field]).toBe(message);
  });

  it('discards honeypot submissions', async () => {
    const response = await postContact({ ...validContactPayload(), website: 'bot' });
    expect(response.status).toBe(201);
    expect(response.body.data.referenceNo).toMatch(/^LW-CE-\d{4}$/);
    expect(await contactRows()).toHaveLength(0);
  });

  it('handles concurrent submissions with unique reference numbers', async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => postContact(validContactPayload()))
    );
    const references = responses.map((response) => response.body.data.referenceNo);
    expect(new Set(references).size).toBe(10);
    const saved = await testDb.db
      .select({ ref: contactEnquiries.referenceNo })
      .from(contactEnquiries)
      .where(eq(contactEnquiries.status, 'new'));
    expect(saved).toHaveLength(10);
  });
});
