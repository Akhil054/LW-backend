import { Writable } from 'node:stream';
import { pino } from 'pino';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  validContactPayload,
  validDemoPayload,
  validJobApplicationPayload,
} from './helpers/payloads.js';
import {
  createTestDatabase,
  resetDatabase,
  silentLogger,
  type TestDatabase,
} from './helpers/testDatabase.js';

const WEBSITE = 'http://localhost:3000';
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

const makeApp = (overrides: Partial<Parameters<typeof createApp>[0]> = {}) =>
  createApp({ db: testDb.db, logger: silentLogger, allowedOrigins: [WEBSITE], ...overrides });

describe('CORS', () => {
  it('answers the browser preflight for the website origin', async () => {
    const response = await request(makeApp())
      .options('/api/v1/demo-requests')
      .set('Origin', WEBSITE)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');
    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(WEBSITE);
    expect(response.headers['access-control-allow-methods']).toContain('POST');
    expect(response.headers['access-control-allow-headers']).toMatch(/content-type/i);
  });

  it('lets the website read the response of a real POST', async () => {
    const response = await request(makeApp())
      .post('/api/v1/contact-enquiries')
      .set('Origin', WEBSITE)
      .send(validContactPayload());
    expect(response.status).toBe(201);
    expect(response.headers['access-control-allow-origin']).toBe(WEBSITE);
  });

  it('gives other origins no CORS permission, so browsers block them', async () => {
    const response = await request(makeApp())
      .options('/api/v1/demo-requests')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('rate limiting', () => {
  const limited = () => makeApp({ rateLimit: { windowMinutes: 10, max: 2 } });

  it('returns 429 with Retry-After and the error envelope after the limit', async () => {
    const app = limited();
    for (let i = 0; i < 2; i += 1) {
      const payload = { ...validDemoPayload(), workEmail: `visitor${i}@example.com` };
      expect((await request(app).post('/api/v1/demo-requests').send(payload)).status).toBe(201);
    }
    const blocked = await request(app).post('/api/v1/demo-requests').send(validDemoPayload());
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      message: 'Too many submissions. Please wait a few minutes and try again.',
    });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(blocked.headers['retry-after'])).toBeLessThanOrEqual(600);
  });

  it('counts each form separately', async () => {
    const app = limited();
    await request(app).post('/api/v1/demo-requests').send(validDemoPayload());
    await request(app)
      .post('/api/v1/demo-requests')
      .send({ ...validDemoPayload(), workEmail: 'second@example.com' });
    const contact = await request(app)
      .post('/api/v1/contact-enquiries')
      .send(validContactPayload());
    expect(contact.status).toBe(201);
  });

  it('never limits the health check or the CORS preflight', async () => {
    const app = makeApp({ rateLimit: { windowMinutes: 10, max: 1 } });
    for (let i = 0; i < 3; i += 1) {
      expect((await request(app).get('/api/v1/health')).status).toBe(200);
      const preflight = await request(app)
        .options('/api/v1/demo-requests')
        .set('Origin', WEBSITE)
        .set('Access-Control-Request-Method', 'POST');
      expect(preflight.status).toBe(204);
    }
  });

  it('uses the proxy-forwarded client IP only when TRUST_PROXY is on', async () => {
    const app = makeApp({ rateLimit: { windowMinutes: 10, max: 1 }, trustProxy: true });
    const first = await request(app)
      .post('/api/v1/demo-requests')
      .set('X-Forwarded-For', '203.0.113.1')
      .send(validDemoPayload());
    const otherVisitor = await request(app)
      .post('/api/v1/demo-requests')
      .set('X-Forwarded-For', '203.0.113.2')
      .send({ ...validDemoPayload(), workEmail: 'other.visitor@example.com' });
    expect([first.status, otherVisitor.status]).toEqual([201, 201]);
  });
});

describe('security headers and request ids', () => {
  it('sends hardening headers', async () => {
    const response = await request(makeApp()).get('/api/v1/health');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    expect(response.headers['strict-transport-security']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('echoes a safe incoming request id and generates one otherwise', async () => {
    const echoed = await request(makeApp()).get('/api/v1/health').set('X-Request-Id', 'abc-123');
    expect(echoed.headers['x-request-id']).toBe('abc-123');
    const generated = await request(makeApp())
      .get('/api/v1/health')
      .set('X-Request-Id', 'bad id with spaces <script>');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

const captureLogs = () => {
  const lines: string[] = [];
  const sink = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk));
      done();
    },
  });
  return { logger: pino({ level: 'trace' }, sink), output: () => lines.join('\n') };
};

describe('logging', () => {
  it('logs a failed save with its type, code and request id but no form data', async () => {
    const failingDb = await createTestDatabase();
    await failingDb.client.exec('drop table website.demo_requests');
    const logs = captureLogs();
    const response = await request(createApp({ db: failingDb.db, logger: logs.logger }))
      .post('/api/v1/demo-requests')
      .set('X-Request-Id', 'req-failure-1')
      .send(validDemoPayload());
    await failingDb.close();

    expect(response.status).toBe(500);
    const failure = logs
      .output()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .find((entry) => entry.msg === 'unhandled error');
    expect(failure).toMatchObject({ errorType: expect.any(String), errorCode: '42P01' });
    expect(JSON.stringify(failure)).toContain('req-failure-1');
    for (const secret of ['Ravi', 'ravi.kumar@example.com', '9876543210', 'Example Pvt Ltd']) {
      expect(logs.output(), secret).not.toContain(secret);
    }
  });

  it('never writes submitted personal data to the logs', async () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
      },
    });
    const logger = pino({ level: 'trace' }, sink);
    const app = makeApp({ logger, ipHashSalt: 'salt-salt-salt-salt' });

    await request(app).post('/api/v1/demo-requests').send(validDemoPayload());
    await request(app)
      .post('/api/v1/contact-enquiries')
      .send({ ...validContactPayload(), message: 'short' });
    await request(app).post('/api/v1/contact-enquiries?email=leak@example.com').send({});
    await request(app).post('/api/v1/job-applications').send(validJobApplicationPayload());

    const output = lines.join('\n');
    expect(output).toContain('LW-DR-0001');
    for (const secret of [
      'Ravi',
      'ravi.kumar@example.com',
      'Ravi.Kumar@Example.com',
      '9876543210',
      'Example Pvt Ltd',
      'Amélie',
      'amelie@example.fr',
      'leak@example.com',
      'Ravi_Kumar_CV',
      '127.0.0.1',
      'salt-salt',
    ]) {
      expect(output, secret).not.toContain(secret);
    }
  });
});
