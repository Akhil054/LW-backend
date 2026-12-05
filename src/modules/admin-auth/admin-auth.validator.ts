import { z } from 'zod';
import { ADMIN_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { FIELD_LIMITS } from '../../constants/validation.constants.js';

export const loginSchema = z.object({
  email: z
    .string({ error: MESSAGES.EMAIL_INVALID })
    .trim()
    .toLowerCase()
    .pipe(z.email(MESSAGES.EMAIL_INVALID).max(FIELD_LIMITS.EMAIL_MAX, MESSAGES.EMAIL_INVALID)),
  password: z
    .string({ error: MESSAGES.PASSWORD_REQUIRED })
    .min(1, MESSAGES.PASSWORD_REQUIRED)
    .max(200),
});
