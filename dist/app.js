import express, {} from 'express';
import { API_PREFIX, API_ROUTES, REQUEST_LIMITS } from './constants/api.constants.js';
import { createErrorHandler, notFoundHandler, } from './common/middleware/error-handler.middleware.js';
import { createRequestLogger } from './common/middleware/request-logger.middleware.js';
import { createCors, securityHeaders, } from './common/middleware/security.middleware.js';
import { createAdminRouter } from './routes/v1/admin.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createJobRouter } from './modules/job-openings/job-openings.routes.js';
import { createSubmissionRouter } from './modules/submissions/submissions.routes.js';
import { createJobOpeningService } from './modules/job-openings/job-openings.service.js';
import { createSubmissionService } from './modules/submissions/submissions.service.js';
const DEFAULT_RATE_LIMIT = { windowMinutes: 10, max: 5 };

export const createApp = ({ db, logger, allowedOrigins = [], rateLimit = DEFAULT_RATE_LIMIT, trustProxy = false, ipHashSalt, admin, }) => {
    const app = express();
    app.disable('x-powered-by');
    // Behind one proxy (Render, Railway, Nginx) the client IP comes from X-Forwarded-For.
    app.set('trust proxy', trustProxy ? 1 : false);
    app.use(createRequestLogger(logger));
    app.use(securityHeaders);
    app.use(createCors(allowedOrigins));
    // 10 KB JSON everywhere, 64 KB for admin replies; job applications parse their own body.
    const parseJson = express.json({ limit: REQUEST_LIMITS.BODY_MAX });
    const parseAdminJson = express.json({ limit: REQUEST_LIMITS.ADMIN_BODY_MAX });
    const jobApplicationsPath = `${API_PREFIX}${API_ROUTES.JOB_APPLICATIONS}`;
    const adminPath = `${API_PREFIX}${API_ROUTES.ADMIN}/`;
    app.use((req, res, next) => {
        if (req.path === jobApplicationsPath)
            return next();
        return (req.path.startsWith(adminPath) ? parseAdminJson : parseJson)(req, res, next);
    });
    const jobOpenings = createJobOpeningService(db);
    app.use(API_PREFIX, createHealthRouter(db, logger));
    app.use(API_PREFIX, createJobRouter(jobOpenings));
    app.use(API_PREFIX, createSubmissionRouter({
        service: createSubmissionService(db),
        jobOpenings,
        logger,
        ipHashSalt,
        rateLimit,
    }));
    if (admin) {
        app.use(`${API_PREFIX}${API_ROUTES.ADMIN}`, createAdminRouter(db, logger, admin, jobOpenings));
    }
    app.use(notFoundHandler);
    app.use(createErrorHandler(logger));
    return app;
};
//# sourceMappingURL=app.js.map