import { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { SUBMISSION_TYPE_CONFIGS } from '../../modules/admin-submissions/admin-submissions.config.js';
import { ADMIN_LIMITS } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { ADMIN_ROUTES, JOB_OPENING_ROUTES, submissionRoutesFor, } from '../../constants/api.constants.js';
import { createAdminAuthController } from '../../modules/admin-auth/admin-auth.controller.js';
import { createAdminJobOpeningController } from '../../modules/job-openings/job-openings.controller.js';
import { createAdminSubmissionController } from '../../modules/admin-submissions/admin-submissions.controller.js';
import { createOriginCheck, createRequireAdmin, noStore } from '../../common/guards/admin.guard.js';
import { createRateLimit } from '../../common/middleware/security.middleware.js';
import { createAdminAuthService } from '../../modules/admin-auth/admin-auth.service.js';
import { createAdminSubmissionService } from '../../modules/admin-submissions/admin-submissions.service.js';
import { createReplyService } from '../../modules/admin-submissions/admin-submissions.reply.service.js';
/** Failed sign-in attempts per IP + email: 5 per 15 minutes (successful ones don't count). */
const loginKey = (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '')
    .trim()
    .toLowerCase()}`;
export const createAdminRouter = (db, logger, settings, jobOpenings) => {
    const authService = createAdminAuthService(db, settings.sessionSecret);
    const submissionService = createAdminSubmissionService(db, jobOpenings);
    const openings = createAdminJobOpeningController(jobOpenings);
    const auth = createAdminAuthController(authService);
    const submissions = createAdminSubmissionController(submissionService, createReplyService({ db, logger, ...settings }));
    const requireAdmin = createRequireAdmin(authService);
    const loginLimit = createRateLimit({ windowMinutes: ADMIN_LIMITS.LOGIN_WINDOW_MINUTES, max: ADMIN_LIMITS.LOGIN_MAX_ATTEMPTS }, logger, 'admin_login', { keyGenerator: loginKey, message: ADMIN_MESSAGES.TOO_MANY_LOGINS, onlyFailures: true });
    const router = Router();
    router.use(noStore, createOriginCheck(settings.allowedOrigins));
    // Every URL names its action (ADMIN_ROUTES, submissionRoutesFor, JOB_OPENING_ROUTES).
    router.post(ADMIN_ROUTES.LOGIN_ADMIN, loginLimit, auth.loginAdmin);
    router.post(ADMIN_ROUTES.LOGOUT_ADMIN, auth.logoutAdmin);
    router.get(ADMIN_ROUTES.GET_CURRENT_ADMIN, requireAdmin(), auth.getCurrentAdmin);
    router.get(ADMIN_ROUTES.GET_DASHBOARD_SUMMARY, requireAdmin(), submissions.getDashboardSummary);
    router.get(ADMIN_ROUTES.DOWNLOAD_RESUME, requireAdmin(), submissions.downloadResume);
    // Job openings: reading is open to every admin, changes need the ADMIN role.
    const R = JOB_OPENING_ROUTES;
    router.get(R.LIST_JOB_OPENINGS, requireAdmin(), openings.listJobOpenings);
    router.get(R.GET_JOB_OPENING, requireAdmin(), openings.getJobOpening);
    router.post(R.CREATE_JOB_OPENING, requireAdmin('ADMIN'), openings.createJobOpening);
    router.put(R.UPDATE_JOB_OPENING, requireAdmin('ADMIN'), openings.updateJobOpening);
    router.patch(R.CHANGE_JOB_OPENING_STATUS, requireAdmin('ADMIN'), openings.changeJobOpeningStatus);
    router.delete(R.DELETE_JOB_OPENING, requireAdmin('ADMIN'), openings.deleteJobOpening);
    // One set of endpoints per form, e.g. /demo-requests/list_demo_requests.
    for (const config of SUBMISSION_TYPE_CONFIGS) {
        const routes = submissionRoutesFor(config.path, config.apiName);
        router.get(routes.LIST, requireAdmin(), submissions.listSubmissions(config));
        router.get(routes.EXPORT_CSV, requireAdmin(), submissions.exportSubmissionsCsv(config));
        router.get(routes.GET, requireAdmin(), submissions.getSubmission(config));
        router.post(routes.MARK_SEEN, requireAdmin(), submissions.markSubmissionsSeen(config));
        router.patch(routes.CHANGE_STATUS, requireAdmin('ADMIN'), submissions.changeSubmissionStatus(config));
        router.post(routes.SEND_REPLY, requireAdmin('ADMIN'), submissions.sendReply(config));
        router.post(routes.RETRY_REPLY, requireAdmin('ADMIN'), submissions.retryReply(config));
    }
    return router;
};
//# sourceMappingURL=admin.routes.js.map