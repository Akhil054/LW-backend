import { createHash, randomInt } from 'node:crypto';
import { FIELD_LIMITS } from '../../constants/validation.constants.js';
/** Salted SHA-256 of the client IP. Without a salt nothing is stored (a bare hash of an IPv4 address is reversible). */
export const hashIp = (ip, salt) => ip && salt ? createHash('sha256').update(`${salt}:${ip}`).digest('hex') : null;
export const getRequestMeta = (req, ipHashSalt) => {
    const userAgent = req.get('user-agent')?.slice(0, FIELD_LIMITS.USER_AGENT_MAX) ?? null;
    return { ipHash: hashIp(req.ip, ipHashSalt), userAgent, receivedAt: new Date() };
};
/** A filled-in honeypot means a bot. Only a non-empty string counts; other types fail validation. */
export const isHoneypotTriggered = (body) => {
    const website = body?.website;
    return typeof website === 'string' && website.trim() !== '';
};
/** A normal-looking receipt for bots, so they get no signal. Nothing is saved. */
export const decoyReceipt = (prefix, now = new Date()) => ({
    id: String(randomInt(1_000, 1_000_000)),
    referenceNo: `${prefix}${String(randomInt(1, 10_000)).padStart(4, '0')}`,
    createdAt: now.toISOString(),
});
//# sourceMappingURL=request-meta.helper.js.map