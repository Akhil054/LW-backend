import { createHmac, timingSafeEqual } from 'node:crypto';
const sign = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');
/** "<payload base64url>.<HMAC-SHA256 base64url>": tamper-proof, readable only by the server. */
export const createSessionToken = (payload, secret) => {
    const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${data}.${sign(data, secret)}`;
};
/** Returns the payload when the signature matches and the token has not expired. */
export const verifySessionToken = (token, secret, now = new Date()) => {
    const [data, signature, extra] = token.split('.');
    if (!data || !signature || extra !== undefined)
        return null;
    const expected = Buffer.from(sign(data, secret));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
        return null;
    try {
        const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
        const valid = Number.isInteger(payload.sub) && payload.exp * 1000 > now.getTime();
        return valid ? payload : null;
    }
    catch {
        return null;
    }
};
/** Reads one cookie from a Cookie header (no cookie-parser dependency). */
export const readCookie = (header, name) => {
    for (const part of header?.split(';') ?? []) {
        const [key, ...value] = part.trim().split('=');
        if (key === name)
            return decodeURIComponent(value.join('='));
    }
    return undefined;
};
//# sourceMappingURL=session-token.helper.js.map