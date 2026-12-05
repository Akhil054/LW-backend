import { createHmac, timingSafeEqual } from 'node:crypto';

export interface SessionPayload {
  /** Admin user id. */
  sub: number;
  /** Expiry, in seconds since the epoch. */
  exp: number;
}

const sign = (data: string, secret: string) =>
  createHmac('sha256', secret).update(data).digest('base64url');

/** "<payload base64url>.<HMAC-SHA256 base64url>": tamper-proof, readable only by the server. */
export const createSessionToken = (payload: SessionPayload, secret: string): string => {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${sign(data, secret)}`;
};

/** Returns the payload when the signature matches and the token has not expired. */
export const verifySessionToken = (
  token: string,
  secret: string,
  now: Date = new Date()
): SessionPayload | null => {
  const [data, signature, extra] = token.split('.');
  if (!data || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(data, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString()) as SessionPayload;
    const valid = Number.isInteger(payload.sub) && payload.exp * 1000 > now.getTime();
    return valid ? payload : null;
  } catch {
    return null;
  }
};

/** Reads one cookie from a Cookie header (no cookie-parser dependency). */
export const readCookie = (header: string | undefined, name: string): string | undefined => {
  for (const part of header?.split(';') ?? []) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
};
