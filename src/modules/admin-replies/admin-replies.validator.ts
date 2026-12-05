import { z } from 'zod';
import { ADMIN_LIMITS as LIMITS } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';

export const replySchema = z.object({
  subject: z
    .string({ error: MESSAGES.REPLY_SUBJECT_LENGTH })
    .trim()
    .min(LIMITS.REPLY_SUBJECT_MIN, MESSAGES.REPLY_SUBJECT_LENGTH)
    .max(LIMITS.REPLY_SUBJECT_MAX, MESSAGES.REPLY_SUBJECT_LENGTH),
  body: z
    .string({ error: MESSAGES.REPLY_BODY_LENGTH })
    .trim()
    .min(LIMITS.REPLY_BODY_MIN, MESSAGES.REPLY_BODY_LENGTH)
    .max(LIMITS.REPLY_BODY_MAX, MESSAGES.REPLY_BODY_LENGTH),
});

export type ReplyInput = z.infer<typeof replySchema>;
