import { createHash, randomInt } from 'node:crypto';
import type { Request } from 'express';
import { FIELD_LIMITS } from '../../constants/validation.constants.js';
import type { SubmissionMeta, SubmissionReceipt } from './submission.helper.js';

/** Salted SHA-256 of the client IP. Without a salt nothing is stored (a bare hash of an IPv4 address is reversible). */
export const hashIp = (ip: string | undefined, salt: string | undefined): string | null =>
  ip && salt ? createHash('sha256').update(`${salt}:${ip}`).digest('hex') : null;

export const getRequestMeta = (req: Request, ipHashSalt: string | undefined): SubmissionMeta => {
  const userAgent = req.get('user-agent')?.slice(0, FIELD_LIMITS.USER_AGENT_MAX) ?? null;
  return { ipHash: hashIp(req.ip, ipHashSalt), userAgent, receivedAt: new Date() };
};

/** A filled-in honeypot means a bot. Only a non-empty string counts; other types fail validation. */
export const isHoneypotTriggered = (body: unknown): boolean => {
  const website = (body as { website?: unknown } | null | undefined)?.website;
  return typeof website === 'string' && website.trim() !== '';
};

/** A normal-looking receipt for bots, so they get no signal. Nothing is saved. */
export const decoyReceipt = (prefix: string, now: Date = new Date()): SubmissionReceipt => ({
  id: String(randomInt(1_000, 1_000_000)),
  referenceNo: `${prefix}${String(randomInt(1, 10_000)).padStart(4, '0')}`,
  createdAt: now.toISOString(),
});
