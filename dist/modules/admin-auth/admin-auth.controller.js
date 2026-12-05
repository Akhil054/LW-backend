import { ADMIN_LIMITS, ADMIN_SESSION_COOKIE } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { loginSchema } from '../admin-submissions/admin-submissions.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';
/** httpOnly: no script can read it; Secure: HTTPS only; SameSite=Strict: never sent by other sites. */
const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
};
export const createAdminAuthController = (auth) => {
    const loginAdmin = async (req, res) => {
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
    const logoutAdmin = (_req, res) => {
        res.clearCookie(ADMIN_SESSION_COOKIE, COOKIE_OPTIONS);
        sendSuccess(res, HTTP_STATUS.OK, ADMIN_MESSAGES.SIGNED_OUT, null);
    };
    const getCurrentAdmin = (_req, res) => {
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { admin: currentAdmin(res) });
    };
    return { loginAdmin, logoutAdmin, getCurrentAdmin };
};
//# sourceMappingURL=admin-auth.controller.js.map