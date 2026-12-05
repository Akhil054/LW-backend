import { ADMIN_LIMITS, ADMIN_MESSAGES, ADMIN_SESSION_COOKIE } from '../constants/adminConstants.js';
import { API_MESSAGES, HTTP_STATUS } from '../constants/apiConstants.js';
import { currentAdmin } from '../middleware/adminGuards.js';
import { loginSchema } from '../schemas/adminSchemas.js';
import { parseWith } from '../schemas/sharedFieldSchemas.js';
import { sendError, sendSuccess } from '../utils/response.js';
/** httpOnly: no script can read it; Secure: HTTPS only; SameSite=Strict: never sent by other sites. */
const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
};
export const createAdminAuthController = (auth) => {
    const login = async (req, res) => {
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
    const logout = (_req, res) => {
        res.clearCookie(ADMIN_SESSION_COOKIE, COOKIE_OPTIONS);
        sendSuccess(res, HTTP_STATUS.OK, ADMIN_MESSAGES.SIGNED_OUT, null);
    };
    const me = (_req, res) => {
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { admin: currentAdmin(res) });
    };
    return { login, logout, me };
};
//# sourceMappingURL=adminAuthController.js.map