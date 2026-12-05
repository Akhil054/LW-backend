import request from 'supertest';
import { createApp } from '../src/app.js';
import { VALIDATION_MESSAGES as M } from '../src/constants/messages.constants.js';
import { jobApplications } from '../src/database/schema.js';
import {
  resumeOf,
  SAMPLE_FILES,
  validDemoPayload,
  validJobApplicationPayload,
} from './helpers/payloads.js';
import {
  createTestDatabase,
  resetDatabase,
  silentLogger,
  type TestDatabase,
} from './helpers/testDatabase.js';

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

const app = () => createApp({ db: testDb.db, logger: silentLogger });
const postApplication = (body: unknown) =>
  request(app())
    .post('/api/v1/job-applications')
    .send(body as object);
const rows = () => testDb.db.select().from(jobApplications);
const fieldErrors = (body: { errors?: { field: string; message: string }[] }) =>
  Object.fromEntries((body.errors ?? []).map((error) => [error.field, error.message]));

describe('POST /api/v1/job-applications', () => {
  it('stores the application with its resume and returns LW-JA-0001', async () => {
    const response = await postApplication(validJobApplicationPayload());

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      message: 'Application received.',
      data: { id: '1', referenceNo: 'LW-JA-0001', createdAt: expect.any(String), duplicate: false },
    });
    const [row] = await rows();
    expect(row).toMatchObject({
      fullName: 'Ravi Kumar',
      email: 'ravi.kumar@example.com',
      jobSlug: 'general',
      jobTitle: 'General application',
      jobOpeningId: null,
      resumeFileName: 'Ravi_Kumar_CV.pdf',
      resumeMimeType: 'application/pdf',
      resumeSizeBytes: SAMPLE_FILES.pdf.length,
      status: 'new',
    });
    expect(Buffer.from(row!.resumeData).equals(SAMPLE_FILES.pdf)).toBe(true);
  });

  it.each([
    ['CV.doc', SAMPLE_FILES.doc, 'application/msword'],
    [
      'CV.DOCX',
      SAMPLE_FILES.docx,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  ])('accepts %s', async (fileName, data, mimeType) => {
    const response = await postApplication({
      ...validJobApplicationPayload(),
      resume: resumeOf(fileName, data),
    });
    expect(response.status).toBe(201);
    const [row] = await rows();
    expect(row?.resumeMimeType).toBe(mimeType);
  });

  it.each([
    ['a missing resume', undefined, M.RESUME_REQUIRED],
    ['an empty file', resumeOf('CV.pdf', Buffer.alloc(0)), M.RESUME_REQUIRED],
    ['a .txt file', resumeOf('CV.txt', Buffer.from('plain text')), M.RESUME_TYPE],
    ['an .exe renamed to .pdf', resumeOf('CV.pdf', SAMPLE_FILES.exe), M.RESUME_TYPE],
    ['a PDF renamed to .docx', resumeOf('CV.docx', SAMPLE_FILES.pdf), M.RESUME_TYPE],
    ['content that is not Base64', { fileName: 'CV.pdf', contentBase64: '%%%' }, M.RESUME_REQUIRED],
  ])('rejects %s and saves nothing', async (_label, resume, message) => {
    const response = await postApplication({ ...validJobApplicationPayload(), resume });
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body).resume).toBe(message);
    expect(await rows()).toHaveLength(0);
  });

  it('rejects a resume over 5 MB', async () => {
    const large = Buffer.concat([SAMPLE_FILES.pdf, Buffer.alloc(5_242_880)]);
    const response = await postApplication({
      ...validJobApplicationPayload(),
      resume: resumeOf('CV.pdf', large),
    });
    expect(response.status).toBe(400);
    expect(fieldErrors(response.body).resume).toBe(M.RESUME_TOO_LARGE);
  });

  it('stores only a safe base name, never a client path', async () => {
    await postApplication({
      ...validJobApplicationPayload(),
      resume: resumeOf('../../etc/<evil>.pdf', SAMPLE_FILES.pdf),
    });
    const [row] = await rows();
    expect(row?.resumeFileName).toBe('_evil_.pdf');
  });

  it.each([
    ['jobSlug', 'Not a slug!', M.JOB_ROLE_REQUIRED],
    ['jobSlug', 'astronaut', M.JOB_ROLE_CLOSED],
    ['email', 'not-an-email', M.EMAIL_INVALID],
    ['phoneNumber', '', M.PHONE_REQUIRED],
    ['consent', false, M.CONSENT_REQUIRED],
  ])('rejects %s = %j', async (field, value, message) => {
    const response = await postApplication({ ...validJobApplicationPayload(), [field]: value });
    expect(fieldErrors(response.body)[field]).toBe(message);
  });

  it('discards honeypot submissions', async () => {
    const response = await postApplication({ ...validJobApplicationPayload(), website: 'bot' });
    expect(response.status).toBe(201);
    expect(response.body.data.referenceNo).toMatch(/^LW-JA-\d{4}$/);
    expect(await rows()).toHaveLength(0);
  });

  it('rejects bodies over 7 MB with 413', async () => {
    const response = await request(app())
      .post('/api/v1/job-applications')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ padding: 'x'.repeat(7_400_000) }));
    expect(response.status).toBe(413);
  });

  it('keeps the 10 KB limit on the other forms', async () => {
    const response = await request(app())
      .post('/api/v1/demo-requests')
      .send({ ...validDemoPayload(), resume: 'x'.repeat(11_000) });
    expect(response.status).toBe(413);
  });
});
