import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// drizzle-kit does not load .env on its own (unlike `npm run dev`), so load it here.
if (existsSync('.env')) process.loadEnvFile('.env');

/**
 * Migrations use DATABASE_URL_MIGRATIONS when set (e.g. Supabase's direct connection),
 * otherwise DATABASE_URL (the session pooler also works for migrations).
 * `npm run db:generate` does not need a database; `db:migrate` and `db:studio` do.
 */
const rawUrl = process.env.DATABASE_URL_MIGRATIONS ?? process.env.DATABASE_URL ?? '';

/**
 * drizzle-kit only takes a URL, so encode TLS there, following the app's DATABASE_SSL rule:
 * require → encrypted (sslmode=no-verify); verify-full → encrypted + certificate check against
 * DATABASE_CA_CERT; disable → plain (local databases only). An explicit sslmode in the URL wins.
 */
const withSsl = (value: string): string => {
  if (!value || value.includes('<PASSWORD>')) return value;
  const parsed = new URL(value);
  const mode = process.env.DATABASE_SSL ?? 'require';
  if (parsed.searchParams.has('sslmode') || mode === 'disable') return value;
  if (mode === 'verify-full') {
    parsed.searchParams.set('sslmode', 'verify-full');
    if (process.env.DATABASE_CA_CERT)
      parsed.searchParams.set('sslrootcert', process.env.DATABASE_CA_CERT);
  } else {
    parsed.searchParams.set('sslmode', 'no-verify');
  }
  return parsed.toString();
};

const url = withSsl(rawUrl);

const needsDatabase = ['migrate', 'studio', 'push', 'pull', 'introspect'].some((command) =>
  process.argv.includes(command)
);
if (needsDatabase && !rawUrl) {
  throw new Error(
    'DATABASE_URL is not set. Create leadwisdom-website-backend/.env from .env.example ' +
      '(cp .env.example .env) and replace <PASSWORD> with your Supabase database password.'
  );
}
if (needsDatabase && rawUrl.includes('<PASSWORD>')) {
  throw new Error(
    'DATABASE_URL in .env still contains <PASSWORD>. Replace it with the real password.'
  );
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  schemaFilter: ['website'],
  dbCredentials: { url },
  migrations: { schema: 'drizzle', table: '__drizzle_migrations' },
  strict: true,
  verbose: true,
});
