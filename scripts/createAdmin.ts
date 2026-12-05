/**
 * Creates an admin panel user. There is no seed data: the first admin is made with this script.
 * The password is typed at a hidden prompt (twice) and is never printed or logged.
 *
 * Usage: npm run admin:create -- --email jane@leadwisdoms.com --name "Jane Doe" [--role VIEWER]
 */
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { parseEnv } from '../src/config/env.config.js';
import { ADMIN_LIMITS, ADMIN_ROLES } from '../src/constants/admin.constants.js';
import { createDatabase, createPool } from '../src/database/client.js';
import { createAdminUserRepository } from '../src/modules/admin-auth/admin-auth.repository.js';
import { createLogger, describeError } from '../src/common/helpers/logger.helper.js';
import { hashPassword } from '../src/common/helpers/password.helper.js';

const argsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(2).max(100),
  role: z.enum(ADMIN_ROLES).default('ADMIN'),
});

/**
 * Terminals wrap pasted text in "bracketed paste" markers (ESC[200~ … ESC[201~); in raw mode
 * they arrive as characters. Drop them, and any other control character, from the input.
 */
// eslint-disable-next-line no-control-regex -- matching terminal control characters is the point
const TERMINAL_NOISE = /\u001b\[20[01]~|[\u0000-\u001f\u007f]/g;

/** Reads one line from the terminal without echoing it (typed or pasted). */
const promptHidden = (question: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error('Run this in an interactive terminal.'));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    let value = '';
    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') process.exit(130); // Ctrl+C
        if (character === '\r' || character === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          return resolve(value.replace(TERMINAL_NOISE, ''));
        }
        value = character === '\u007f' ? value.slice(0, -1) : value + character;
      }
    };
    stdin.on('data', onData);
  });

const logger = createLogger('info');
const { values } = parseArgs({
  options: { email: { type: 'string' }, name: { type: 'string' }, role: { type: 'string' } },
});
const args = argsSchema.safeParse(values);
if (!args.success) {
  logger.error(
    'usage: npm run admin:create -- --email <email> --name "<name>" [--role ADMIN|VIEWER]'
  );
  process.exit(1);
}

const password = await promptHidden(`Password (min ${ADMIN_LIMITS.PASSWORD_MIN} characters): `);
if (
  password.length < ADMIN_LIMITS.PASSWORD_MIN ||
  password !== (await promptHidden('Repeat password: '))
) {
  logger.error(`passwords must match and be at least ${ADMIN_LIMITS.PASSWORD_MIN} characters`);
  process.exit(1);
}

const pool = createPool(parseEnv(process.env));
try {
  const admin = await createAdminUserRepository(createDatabase(pool)).insert({
    ...args.data,
    passwordHash: await hashPassword(password),
  });
  logger.info({ id: admin?.id, role: admin?.role }, 'admin user created');
} catch (error) {
  const details = describeError(error);
  const duplicate = details.errorCode === '23505';
  logger.error(
    details,
    duplicate ? 'an admin with this email already exists' : 'admin not created'
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
