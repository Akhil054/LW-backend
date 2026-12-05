import type { CookieOptions, RequestHandler } from 'express';
import { ADMIN_LIMITS, ADMIN_SESSION_COOKIE } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { loginSchema } from './admin-auth.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import type { AdminAuthService } from './admin-auth.service.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/',
};

export const createAdminAuthController = (auth: AdminAuthService) => {
  const loginAdmin: RequestHandler = async (req, res) => {
    const input = parseWith(loginSchema, req.body);
    if (!input.ok) {
      sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
      return;
    }
    const session = await auth.login(input.data.email, input.data.password);
    if (!session) {
      sendError(res, HTTP_STATUS.UNAUTHORIZED, ADMIN_MESSAGES.INVALID_LOGIN);
      return;
    }
    res.cookie(ADMIN_SESSION_COOKIE, session.token, {
      ...COOKIE_OPTIONS,
      maxAge: ADMIN_LIMITS.SESSION_HOURS * 3_600_000,
    });
    sendSuccess(res, HTTP_STATUS.OK, ADMIN_MESSAGES.SIGNED_IN, { admin: session.admin });
  };

  const logoutAdmin: RequestHandler = (_req, res) => {
    res.clearCookie(ADMIN_SESSION_COOKIE, COOKIE_OPTIONS);
    sendSuccess(res, HTTP_STATUS.OK, ADMIN_MESSAGES.SIGNED_OUT, null);
  };

  const getCurrentAdmin: RequestHandler = (_req, res) => {
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { admin: currentAdmin(res) });
  };

  return { loginAdmin, logoutAdmin, getCurrentAdmin };
};
