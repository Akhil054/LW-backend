import request from 'supertest';
import { ADMIN_MESSAGES } from '../src/constants/messages.constants.js';
import { adminUsers } from '../src/database/schema.js';
import {
  ADMIN_API,
  ADMIN_ORIGIN,
  createAdminApp,
  createAdminUser,
  login,
  signIn,
} from './helpers/admin.js';
import { createTestDatabase, type TestDatabase } from './helpers/testDatabase.js';

let testDb: TestDatabase;
beforeAll(async () => {
  testDb = await createTestDatabase();
  await createAdminUser(testDb.db, 'ADMIN');
  await createAdminUser(testDb.db, 'VIEWER');
});
afterAll(async () => {
  await testDb.close();
});

describe('POST /admin/auth/login', () => {
  it('signs in with a secure, httpOnly, SameSite=Strict 8-hour cookie', async () => {
    const response = await login(createAdminApp(testDb.db), 'ADMIN@example.com');
    expect(response.status).toBe(200);
    expect(response.body.data.admin).toEqual({
      id: expect.any(Number),
      name: 'ADMIN User',
      email: 'admin@example.com',
      role: 'ADMIN',
    });
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toMatch(/^lw_admin_session=[^;]+;/);
    expect(cookie).toMatch(/Max-Age=28800/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('gives the same generic answer for a wrong password and an unknown email', async () => {
    const app = createAdminApp(testDb.db);
    for (const response of [
      await login(app, 'admin@example.com', 'wrong password!'),
      await login(app, 'nobody@example.com'),
    ]) {
      expect(response.status).toBe(401);
      expect(response.body.message).toBe(ADMIN_MESSAGES.INVALID_LOGIN);
      expect(response.headers['set-cookie']).toBeUndefined();
    }
  });

  it('refuses a deactivated admin, even with an existing session', async () => {
    const app = createAdminApp(testDb.db);
    const cookie = await signIn(app, 'viewer@example.com');
    await testDb.db.update(adminUsers).set({ isActive: false });
    expect((await login(app, 'viewer@example.com')).status).toBe(401);
    const me = await request(app).get(`${ADMIN_API}/auth/get_current_admin`).set('Cookie', cookie);
    expect(me.status).toBe(401);
    await testDb.db.update(adminUsers).set({ isActive: true });
  });

  it('returns field errors for malformed input', async () => {
    const response = await login(createAdminApp(testDb.db), 'not-an-email', '');
    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'email', message: ADMIN_MESSAGES.EMAIL_INVALID },
      { field: 'password', message: ADMIN_MESSAGES.PASSWORD_REQUIRED },
    ]);
  });

  it('allows 5 failed attempts per IP and email in 15 minutes; successful ones do not count', async () => {
    const app = createAdminApp(testDb.db);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      expect((await login(app, 'admin@example.com')).status).toBe(200);
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await login(app, 'admin@example.com', 'wrong password!')).status).toBe(401);
    }
    const blocked = await login(app, 'admin@example.com');
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toBe(ADMIN_MESSAGES.TOO_MANY_LOGINS);
    expect((await login(app, 'viewer@example.com')).status).toBe(200);
  });

  it('refuses sign-in from another origin (CSRF)', async () => {
    const app = createAdminApp(testDb.db);
    const body = { email: 'admin@example.com', password: 'x' };
    for (const origin of ['https://evil.example', undefined]) {
      const call = request(app).post(`${ADMIN_API}/auth/login_admin`);
      const response = await (origin ? call.set('Origin', origin) : call).send(body);
      expect(response.status).toBe(403);
      expect(response.body.message).toBe(ADMIN_MESSAGES.ORIGIN_REJECTED);
    }
  });
});

describe('session', () => {
  it('GET /me returns the signed-in admin; a tampered cookie is refused', async () => {
    const app = createAdminApp(testDb.db);
    const cookie = await signIn(app, 'admin@example.com');
    const me = await request(app).get(`${ADMIN_API}/auth/get_current_admin`).set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body.data.admin.email).toBe('admin@example.com');

    const tampered = cookie.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A'));
    const refused = await request(app)
      .get(`${ADMIN_API}/auth/get_current_admin`)
      .set('Cookie', tampered);
    expect(refused.status).toBe(401);
  });

  it('logout clears the cookie', async () => {
    const response = await request(createAdminApp(testDb.db))
      .post(`${ADMIN_API}/auth/logout_admin`)
      .set('Origin', ADMIN_ORIGIN);
    expect(response.status).toBe(200);
    expect(String(response.headers['set-cookie'])).toMatch(
      /lw_admin_session=;.*Expires=Thu, 01 Jan 1970/
    );
  });
});
