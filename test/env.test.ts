import { parseEnv } from '../src/config/env.config.js';

const base = {
  DATABASE_URL: 'postgresql://user:secret@localhost:5432/postgres',
  ADMIN_SESSION_SECRET: 'x'.repeat(32),
};

describe('parseEnv', () => {
  it('applies defaults', () => {
    expect(parseEnv(base)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 5000,
      DATABASE_SSL: 'require',
      ALLOWED_ORIGINS: ['http://localhost:3000'],
      TRUST_PROXY: false,
    });
  });

  it('splits allowed origins', () => {
    expect(
      parseEnv({ ...base, ALLOWED_ORIGINS: 'http://localhost:3000, https://demo.example.com' })
        .ALLOWED_ORIGINS
    ).toEqual(['http://localhost:3000', 'https://demo.example.com']);
  });

  it('rejects a missing or non-PostgreSQL DATABASE_URL without echoing secrets', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ DATABASE_URL: 'mysql://user:secret@host/db' })).toThrow(/DATABASE_URL/);
    try {
      parseEnv({ DATABASE_URL: 'mysql://user:secret@host/db' });
    } catch (error) {
      expect(String(error)).not.toContain('secret');
    }
  });

  it('requires a CA certificate for verify-full', () => {
    expect(() => parseEnv({ ...base, DATABASE_SSL: 'verify-full' })).toThrow(/DATABASE_CA_CERT/);
  });
});
