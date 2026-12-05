import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Database } from '../src/database/client.js';
import { createTestDatabase, silentLogger, type TestDatabase } from './helpers/testDatabase.js';

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(async () => {
  await testDb.close();
});

const app = () => createApp({ db: testDb.db, logger: silentLogger });

describe('GET /api/v1/health', () => {
  it('reports ok when the database answers', async () => {
    const response = await request(app()).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'ok',
      data: { status: 'ok', database: 'ok' },
    });
  });

  it('returns 503 when the database is unreachable', async () => {
    const brokenDb = {
      execute: () => Promise.reject(new Error('connection refused')),
    } as unknown as Database;
    const response = await request(createApp({ db: brokenDb, logger: silentLogger })).get(
      '/api/v1/health'
    );
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      success: false,
      data: { status: 'error', database: 'error' },
    });
  });
});

describe('common responses', () => {
  it('returns the error envelope for unknown routes', async () => {
    const response = await request(app()).get('/api/v1/nope');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'The requested resource was not found.',
    });
  });

  it('returns 400 for malformed JSON', async () => {
    const response = await request(app())
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: 'The request body is not valid JSON.',
    });
  });

  it('returns 413 for bodies over 10 KB', async () => {
    const response = await request(app())
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ message: 'x'.repeat(11_000) }));
    expect(response.status).toBe(413);
    expect(response.body.success).toBe(false);
  });

  it('does not advertise Express', async () => {
    const response = await request(app()).get('/api/v1/health');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
