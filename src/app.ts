import express, { type Express } from 'express';
import {
  API_PREFIX,
  API_ROUTES,
  CUSTOMER_ROUTES,
  REQUEST_LIMITS,
} from './constants/api.constants.js';
import type { Database } from './database/client.js';
import {
  createErrorHandler,
  notFoundHandler,
} from './common/middleware/error-handler.middleware.js';
import { createRequestLogger } from './common/middleware/request-logger.middleware.js';
import {
  createCors,
  securityHeaders,
  type RateLimitSettings,
} from './common/middleware/security.middleware.js';
import { createAdminRouter, type AdminSettings } from './routes/v1/admin.routes.js';
import { createCustomerRouter } from './modules/customers/customers.routes.js';
import { createCustomerService } from './modules/customers/customers.service.js';
import { createDemoRequestRouter } from './modules/demo-requests/demo-requests.routes.js';
import { createDemoRequestService } from './modules/demo-requests/demo-requests.service.js';
import { createContactEnquiryRouter } from './modules/contact-enquiries/contact-enquiries.routes.js';
import { createContactEnquiryService } from './modules/contact-enquiries/contact-enquiries.service.js';
import { createJobApplicationRouter } from './modules/job-applications/job-applications.routes.js';
import { createJobApplicationService } from './modules/job-applications/job-applications.service.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createJobRouter } from './modules/job-openings/job-openings.routes.js';
import { createJobOpeningService } from './modules/job-openings/job-openings.service.js';
import type { Logger } from './common/helpers/logger.helper.js';

export interface AppDependencies {
  db: Database;
  logger: Logger;
  /** Website origins allowed to call the API from a browser. */
  allowedOrigins?: readonly string[];
  rateLimit?: RateLimitSettings;
  trustProxy?: boolean;
  /** Secret salt for hashing client IPs; when absent, IP hashes are not stored. */
  ipHashSalt?: string;
  /** Admin panel API (/api/v1/admin); not mounted when absent. */
  admin?: AdminSettings;
}

const DEFAULT_RATE_LIMIT: RateLimitSettings = { windowMinutes: 10, max: 5 };

/**
 * Builds the Express app from its dependencies, so tests can pass an in-memory PGlite
 * database and a silent logger. `server.ts` wires the real ones.
 */
export const createApp = ({
  db,
  logger,
  allowedOrigins = [],
  rateLimit = DEFAULT_RATE_LIMIT,
  trustProxy = false,
  ipHashSalt,
  admin,
}: AppDependencies): Express => {
  const app = express();

  app.disable('x-powered-by');
  // Behind one proxy (Render, Railway, Nginx) the client IP comes from X-Forwarded-For.
  app.set('trust proxy', trustProxy ? 1 : false);

  app.use(createRequestLogger(logger));
  app.use(securityHeaders);
  app.use(createCors(allowedOrigins));
  // 10 KB JSON everywhere, 64 KB for admin replies; job applications and customer logo uploads
  // parse their own body.
  const parseJson = express.json({ limit: REQUEST_LIMITS.BODY_MAX });
  const parseAdminJson = express.json({ limit: REQUEST_LIMITS.ADMIN_BODY_MAX });
  const jobApplicationsPath = `${API_PREFIX}${API_ROUTES.JOB_APPLICATIONS}`;
  const adminPath = `${API_PREFIX}${API_ROUTES.ADMIN}/`;
  const customerLogoUploadPath = `${API_PREFIX}${API_ROUTES.ADMIN}${CUSTOMER_ROUTES.UPLOAD_CUSTOMER_LOGO.replace(':id', '')}`;
  app.use((req, res, next) => {
    if (req.path === jobApplicationsPath) return next();
    if (req.path.startsWith(customerLogoUploadPath)) return next();
    return (req.path.startsWith(adminPath) ? parseAdminJson : parseJson)(req, res, next);
  });

  const jobOpenings = createJobOpeningService(db);
  const customers = createCustomerService(db);
  app.use(API_PREFIX, createHealthRouter(db, logger));
  app.use(API_PREFIX, createJobRouter(jobOpenings));
  app.use(API_PREFIX, createCustomerRouter(customers));
  const submissionDeps = { logger, ipHashSalt, rateLimit };
  app.use(API_PREFIX, createDemoRequestRouter(createDemoRequestService(db), submissionDeps));
  app.use(API_PREFIX, createContactEnquiryRouter(createContactEnquiryService(db), submissionDeps));
  app.use(
    API_PREFIX,
    createJobApplicationRouter(createJobApplicationService(db), jobOpenings, submissionDeps)
  );

  if (admin) {
    app.use(
      `${API_PREFIX}${API_ROUTES.ADMIN}`,
      createAdminRouter(db, logger, admin, jobOpenings, customers)
    );
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
};
