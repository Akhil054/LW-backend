import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
/** scrypt (N=2^15, r=8, p=1), 16-byte random salt per user, 64-byte key. */
const PARAMS = { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const PREFIX = 'scrypt';
const derive = (password, salt) => new Promise((resolve, reject) => scrypt(password, salt, KEY_LENGTH, PARAMS, (error, key) => error ? reject(error) : resolve(key)));
/** Stored as "scrypt$<salt base64>$<key base64>". */
export const hashPassword = async (password) => {
    const salt = randomBytes(SALT_BYTES);
    const key = await derive(password, salt);
    return [PREFIX, salt.toString('base64'), key.toString('base64')].join('$');
};
export const verifyPassword = async (password, stored) => {
    const [prefix, salt, key] = stored.split('$');
    if (prefix !== PREFIX || !salt || !key)
        return false;
    const expected = Buffer.from(key, 'base64');
    const actual = await derive(password, Buffer.from(salt, 'base64'));
    return actual.length === expected.length && timingSafeEqual(actual, expected);
};
/** A valid hash of a random password: checked when the email is unknown, so timing matches. */
export const DUMMY_PASSWORD_HASH = await hashPassword(randomBytes(SALT_BYTES).toString('hex'));
//# sourceMappingURL=password.helper.js.map