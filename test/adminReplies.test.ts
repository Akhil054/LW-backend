import request from 'supertest';
import { ADMIN_MESSAGES } from '../src/constants/messages.constants.js';
import { validateContactEnquiry } from '../src/modules/contact-enquiries/contact-enquiries.validator.js';
import { createContactEnquiryService } from '../src/modules/contact-enquiries/contact-enquiries.service.js';
import { buildAdminReplyEmail } from '../src/modules/admin-replies/admin-replies.template.js';
import {
  ADMIN_API,
  ADMIN_ORIGIN,
  createAdminApp,
  createAdminUser,
  createRecordingMailer,
  signIn,
} from './helpers/admin.js';
import { validContactPayload } from './helpers/payloads.js';
import { createTestDatabase, resetDatabase, type TestDatabase } from './helpers/testDatabase.js';

const REPLY = {
  subject: 'Re: Mobile app — LW-CE-0001',
  body: 'Thank you for reaching out.\n\nWe can help.',
};

let testDb: TestDatabase;
let cookie: string;
let recorder: ReturnType<typeof createRecordingMailer>;
const app = () => createAdminApp(testDb.db, recorder.mailer);
/** POSTs to a contact-enquiries endpoint, e.g. post('/send_contact_enquiry_reply/1'). */
const post = (path: string, body: object = REPLY) =>
  request(app())
    .post(`${ADMIN_API}/contact-enquiries${path}`)
    .set('Origin', ADMIN_ORIGIN)
    .set('Cookie', cookie)
    .send(body);
const detail = async () =>
  (
    await request(app())
      .get(`${ADMIN_API}/contact-enquiries/get_contact_enquiry/1`)
      .set('Cookie', cookie)
  ).body.data;

beforeAll(async () => {
  testDb = await createTestDatabase();
  await createAdminUser(testDb.db, 'ADMIN');
  recorder = createRecordingMailer();
  cookie = await signIn(app(), 'admin@example.com');
});
beforeEach(async () => {
  await resetDatabase(testDb.client);
  recorder.sent.length = 0;
  recorder.failing = false;
  const input = validateContactEnquiry({ ...validContactPayload(), fullName: "Zoë O'Brien" });
  if (!input.ok) throw new Error('invalid fixture');
  await createContactEnquiryService(testDb.db).createContactEnquiry(input.data, {
    ipHash: null,
    userAgent: null,
    receivedAt: new Date(),
  });
});
afterAll(async () => {
  await testDb.close();
});

describe('POST /admin/{type}/:id/replies', () => {
  it('emails the submitter, stores the reply as SENT and moves "new" to "contacted"', async () => {
    const response = await post('/send_contact_enquiry_reply/1');
    expect(response.status).toBe(201);
    expect(response.body.message).toBe(ADMIN_MESSAGES.REPLY_SENT);
    expect(response.body.data.reply).toMatchObject({
      subject: REPLY.subject,
      sentTo: 'amelie@example.fr',
      sentByName: 'ADMIN User',
      emailStatus: 'SENT',
      emailError: null,
    });
    expect(recorder.sent).toHaveLength(1);
    expect(recorder.sent[0]).toMatchObject({
      to: 'amelie@example.fr',
      replyTo: 'support@example.com',
      subject: REPLY.subject,
    });
    const after = await detail();
    expect(after.submission.status).toBe('contacted');
    expect(after.replies).toHaveLength(1);
    expect(after.statusHistory[0]).toMatchObject({
      fromStatus: 'new',
      toStatus: 'contacted',
      note: ADMIN_MESSAGES.AUTO_CONTACTED_NOTE,
    });
  });

  it('does not change a status that is already past "new"', async () => {
    await request(app())
      .patch(`${ADMIN_API}/contact-enquiries/change_contact_enquiry_status/1`)
      .set('Origin', ADMIN_ORIGIN)
      .set('Cookie', cookie)
      .send({ status: 'closed' });
    expect((await post('/send_contact_enquiry_reply/1')).status).toBe(201);
    expect((await detail()).submission.status).toBe('closed');
  });

  it('stores a failed email as FAILED with the error, keeps the status, and can be retried', async () => {
    recorder.failing = true;
    const failed = await post('/send_contact_enquiry_reply/1');
    expect(failed.status).toBe(201);
    expect(failed.body.message).toBe(ADMIN_MESSAGES.REPLY_FAILED);
    expect(failed.body.data.reply).toMatchObject({
      emailStatus: 'FAILED',
      emailError: '550 mailbox unavailable',
    });
    expect((await detail()).submission.status).toBe('new');

    recorder.failing = false;
    const retried = await post(`/retry_contact_enquiry_reply/1/${failed.body.data.reply.id}`, {});
    expect(retried.status).toBe(200);
    expect(retried.body.data.reply).toMatchObject({ emailStatus: 'SENT', emailError: null });
    expect((await detail()).submission.status).toBe('contacted');
    expect(
      (await post(`/retry_contact_enquiry_reply/1/${failed.body.data.reply.id}`, {})).status
    ).toBe(409);
    expect((await post('/retry_contact_enquiry_reply/1/999', {})).status).toBe(404);
  });

  it('validates subject and body', async () => {
    const response = await post('/send_contact_enquiry_reply/1', { subject: 'Hi', body: 'short' });
    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'subject', message: ADMIN_MESSAGES.REPLY_SUBJECT_LENGTH },
      { field: 'body', message: ADMIN_MESSAGES.REPLY_BODY_LENGTH },
    ]);
    expect(recorder.sent).toHaveLength(0);
  });

  it('is 404 for an unknown submission', async () => {
    const response = await request(app())
      .post(`${ADMIN_API}/demo-requests/send_demo_request_reply/42`)
      .set('Origin', ADMIN_ORIGIN)
      .set('Cookie', cookie)
      .send(REPLY);
    expect(response.status).toBe(404);
  });
});

describe('admin reply email template', () => {
  it('escapes HTML, strips line breaks from headers and adds the signature and reference', () => {
    const email = buildAdminReplyEmail({
      to: 'a@example.com\r\nBcc: victim@example.com',
      from: 'LW <no-reply@example.com>',
      replyTo: 'support@example.com',
      subject: 'Hello\nBcc: victim@example.com',
      body: '<script>alert(1)</script>\nLine two',
      recipientName: "Zoë <b>O'Brien</b>",
      referenceNo: 'LW-CE-0001',
    });
    expect(email.to).toBe('a@example.com Bcc: victim@example.com');
    expect(email.subject).toBe('Hello Bcc: victim@example.com');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br>Line two');
    expect(email.html).toContain('Dear Zoë &lt;b&gt;O&#39;Brien&lt;/b&gt;,');
    expect(email.html).not.toContain('<script>');
    expect(email.text).toContain('Kind regards,\nLead Wisdom Solutions');
    expect(email.text).toContain('Reference: LW-CE-0001');
  });
});
