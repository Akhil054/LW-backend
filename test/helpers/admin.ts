import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import type { AdminRole } from '../../src/constants/admin.constants.js';
import type { Database } from '../../src/database/client.js';
import { createAdminUserRepository } from '../../src/modules/admin-auth/admin-auth.repository.js';
import type { MailMessage } from '../../src/integrations/mail/mailer.js';
import { hashPassword } from '../../src/common/helpers/password.helper.js';
import { silentLogger } from './testDatabase.js';

export const ADMIN_ORIGIN = 'http://localhost:3001';
export const ADMIN_API = '/api/v1/admin';
export const PASSWORD = 'correct horse battery staple';
const passwordHash = hashPassword(PASSWORD);

/** Records sent emails; `failing = true` makes the next sends throw like a refusing provider. */
export const createRecordingMailer = () => {
  const recorder = {
    sent: [] as MailMessage[],
    failing: false,
    mailer: {
      async send(message: MailMessage) {
        if (recorder.failing) throw new Error('550 mailbox unavailable');
        recorder.sent.push(message);
      },
    },
  };
  return recorder;
};

export const createAdminApp = (db: Database, mailer = createRecordingMailer().mailer): Express =>
  createApp({
    db,
    logger: silentLogger,
    admin: {
      sessionSecret: 'test-secret-'.repeat(4),
      allowedOrigins: [ADMIN_ORIGIN],
      mailer,
      mailFrom: 'Lead Wisdom <no-reply@example.com>',
      mailReplyTo: 'support@example.com',
    },
  });

export const createAdminUser = async (db: Database, role: AdminRole = 'ADMIN') =>
  createAdminUserRepository(db).insert({
    name: `${role} User`,
    email: `${role.toLowerCase()}@example.com`,
    role,
    passwordHash: await passwordHash,
  });

export const login = (app: Express, email: string, password = PASSWORD) =>
  request(app)
    .post(`${ADMIN_API}/auth/login_admin`)
    .set('Origin', ADMIN_ORIGIN)
    .send({ email, password });

/** Signs in and returns the Cookie header value to send with later requests. */
export const signIn = async (app: Express, email: string): Promise<string> => {
  const response = await login(app, email);
  const [cookie] = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
  if (!cookie) throw new Error(`sign-in failed with ${response.status}`);
  return cookie.split(';')[0] ?? '';
};
