import { ADMIN_SESSION_COOKIE } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { sendError } from '../helpers/api-response.helper.js';
import { readCookie } from '../helpers/session-token.helper.js';
const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** The admin attached by `requireAdmin`. */
export const currentAdmin = (res) => res.locals.admin;
/**
 * 401 without a valid session; 403 when a role is required and the admin lacks it
 * (VIEWER is read-only, so every change requires ADMIN).
 */
export const createRequireAdmin = (auth) => (role) => async (req, res, next) => {
    const admin = await auth.authenticate(readCookie(req.headers.cookie, ADMIN_SESSION_COOKIE));
    if (!admin) {
        sendError(res, HTTP_STATUS.UNAUTHORIZED, ADMIN_MESSAGES.UNAUTHENTICATED);
        return;
    }
    if (role && admin.role !== role) {
        sendError(res, HTTP_STATUS.FORBIDDEN, ADMIN_MESSAGES.FORBIDDEN);
        return;
    }
    res.locals.admin = admin;
    next();
};
/**
 * CSRF protection for admin changes: the browser's Origin header must be the admin app.
 * Together with the SameSite=Strict cookie, another site cannot make changes as the admin.
 */
export const createOriginCheck = (allowedOrigins) => (req, res, next) => {
    const origin = req.get('origin');
    if (READ_ONLY_METHODS.has(req.method) || (origin && allowedOrigins.includes(origin))) {
        next();
        return;
    }
    sendError(res, HTTP_STATUS.FORBIDDEN, ADMIN_MESSAGES.ORIGIN_REJECTED);
};
/** Admin responses hold personal data: never cache them. */
export const noStore = (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
};
//# sourceMappingURL=admin.guard.js.map