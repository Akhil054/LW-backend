import { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { SUBMISSION_TYPE_CONFIGS } from '../config/submissionTypes.js';
import { ADMIN_LIMITS, ADMIN_MESSAGES } from '../constants/adminConstants.js';
import { createAdminAuthController } from '../controllers/adminAuthController.js';
import { createAdminJobOpeningController } from '../controllers/adminJobOpeningController.js';
import { createAdminSubmissionController } from '../controllers/adminSubmissionController.js';
import { createOriginCheck, createRequireAdmin, noStore } from '../middleware/adminGuards.js';
import { createRateLimit } from '../middleware/security.js';
import { createAdminAuthService } from '../services/adminAuthService.js';
import { createAdminSubmissionService } from '../services/adminSubmissionService.js';
import { createReplyService } from '../services/replyService.js';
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
    router.post('/auth/login', loginLimit, auth.login);
    router.post('/auth/logout', auth.logout);
    router.get('/auth/me', requireAdmin(), auth.me);
    router.get('/dashboard/summary', requireAdmin(), submissions.dashboard);
    router.get('/job-applications/:id/resume', requireAdmin(), submissions.resume);
    router.get('/job-openings', requireAdmin(), openings.list);
    router.post('/job-openings', requireAdmin('ADMIN'), openings.create);
    router.get('/job-openings/:id', requireAdmin(), openings.detail);
    router.put('/job-openings/:id', requireAdmin('ADMIN'), openings.update);
    router.patch('/job-openings/:id/status', requireAdmin('ADMIN'), openings.changeStatus);
    router.delete('/job-openings/:id', requireAdmin('ADMIN'), openings.remove);
    for (const config of SUBMISSION_TYPE_CONFIGS) {
        const base = `/${config.path}`;
        router.get(base, requireAdmin(), submissions.list(config));
        router.get(`${base}/export.csv`, requireAdmin(), submissions.exportCsv(config));
        router.get(`${base}/:id`, requireAdmin(), submissions.detail(config));
        router.post(`${base}/seen`, requireAdmin(), submissions.markSeen(config));
        router.patch(`${base}/:id/status`, requireAdmin('ADMIN'), submissions.changeStatus(config));
        router.post(`${base}/:id/replies`, requireAdmin('ADMIN'), submissions.reply(config));
        router.post(`${base}/:id/replies/:replyId/retry`, requireAdmin('ADMIN'), submissions.retryReply(config));
    }
    return router;
};
//# sourceMappingURL=adminRoutes.js.map