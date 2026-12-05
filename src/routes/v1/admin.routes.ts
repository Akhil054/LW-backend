import express, { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { SUBMISSION_TYPE_CONFIGS } from '../../modules/admin-submissions/admin-submissions.config.js';
import { ADMIN_LIMITS } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import {
  ADMIN_ROUTES,
  CUSTOMER_ROUTES,
  JOB_OPENING_ROUTES,
  REQUEST_LIMITS,
  submissionRoutesFor,
} from '../../constants/api.constants.js';
import { createAdminAuthController } from '../../modules/admin-auth/admin-auth.controller.js';
import { createAdminCustomerController } from '../../modules/customers/customers.controller.js';
import type { CustomerService } from '../../modules/customers/customers.service.js';
import { createAdminJobOpeningController } from '../../modules/job-openings/job-openings.controller.js';
import { createAdminSubmissionController } from '../../modules/admin-submissions/admin-submissions.controller.js';
import { createAdminReplyController } from '../../modules/admin-replies/admin-replies.controller.js';
import { createReplyService } from '../../modules/admin-replies/admin-replies.service.js';
import { createAdminDashboardController } from '../../modules/admin-dashboard/admin-dashboard.controller.js';
import { createAdminDashboardService } from '../../modules/admin-dashboard/admin-dashboard.service.js';
import { createJobApplicationAdminController } from '../../modules/job-applications/job-applications.controller.js';
import { createJobApplicationService } from '../../modules/job-applications/job-applications.service.js';
import type { Database } from '../../database/client.js';
import { createOriginCheck, createRequireAdmin, noStore } from '../../common/guards/admin.guard.js';
import { createRateLimit } from '../../common/middleware/security.middleware.js';
import { createAdminAuthService } from '../../modules/admin-auth/admin-auth.service.js';
import { createAdminSubmissionService } from '../../modules/admin-submissions/admin-submissions.service.js';
import type { JobOpeningService } from '../../modules/job-openings/job-openings.service.js';
import type { Mailer } from '../../integrations/mail/mailer.js';
import type { Logger } from '../../common/helpers/logger.helper.js';

export interface AdminSettings {
  sessionSecret: string;
  /** The admin app's origin(s); changes from anywhere else are refused (CSRF). */
  allowedOrigins: readonly string[];
  mailer: Mailer;
  mailFrom: string;
  mailReplyTo: string;
}

/** Failed sign-in attempts per IP + email: 5 per 15 minutes (successful ones don't count). */
const loginKey = (req: { ip?: string; body?: { email?: unknown } }) =>
  `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '')
    .trim()
    .toLowerCase()}`;

export const createAdminRouter = (
  db: Database,
  logger: Logger,
  settings: AdminSettings,
  jobOpenings: JobOpeningService,
  customerService: CustomerService
): Router => {
  const authService = createAdminAuthService(db, settings.sessionSecret);
  const openings = createAdminJobOpeningController(jobOpenings);
  const customers = createAdminCustomerController(customerService);
  const auth = createAdminAuthController(authService);
  const submissions = createAdminSubmissionController(createAdminSubmissionService(db));
  const replies = createAdminReplyController(createReplyService({ db, logger, ...settings }));
  const dashboard = createAdminDashboardController(createAdminDashboardService(db, jobOpenings));
  const jobApplications = createJobApplicationAdminController(createJobApplicationService(db));
  const requireAdmin = createRequireAdmin(authService);
  const loginLimit = createRateLimit(
    { windowMinutes: ADMIN_LIMITS.LOGIN_WINDOW_MINUTES, max: ADMIN_LIMITS.LOGIN_MAX_ATTEMPTS },
    logger,
    'admin_login',
    { keyGenerator: loginKey, message: ADMIN_MESSAGES.TOO_MANY_LOGINS, onlyFailures: true }
  );

  const router = Router();
  router.use(noStore, createOriginCheck(settings.allowedOrigins));

  // Every URL names its action (ADMIN_ROUTES, submissionRoutesFor, JOB_OPENING_ROUTES,
  // CUSTOMER_ROUTES).
  router.post(ADMIN_ROUTES.LOGIN_ADMIN, loginLimit, auth.loginAdmin);
  router.post(ADMIN_ROUTES.LOGOUT_ADMIN, auth.logoutAdmin);
  router.get(ADMIN_ROUTES.GET_CURRENT_ADMIN, requireAdmin(), auth.getCurrentAdmin);
  router.get(ADMIN_ROUTES.GET_DASHBOARD_SUMMARY, requireAdmin(), dashboard.getDashboardSummary);
  router.get(ADMIN_ROUTES.DOWNLOAD_RESUME, requireAdmin(), jobApplications.downloadResume);

  // Job openings: reading is open to every admin, changes need the ADMIN role.
  const R = JOB_OPENING_ROUTES;
  router.get(R.LIST_JOB_OPENINGS, requireAdmin(), openings.listJobOpenings);
  router.get(R.GET_JOB_OPENING, requireAdmin(), openings.getJobOpening);
  router.post(R.CREATE_JOB_OPENING, requireAdmin('ADMIN'), openings.createJobOpening);
  router.put(R.UPDATE_JOB_OPENING, requireAdmin('ADMIN'), openings.updateJobOpening);
  router.patch(R.CHANGE_JOB_OPENING_STATUS, requireAdmin('ADMIN'), openings.changeJobOpeningStatus);
  router.delete(R.DELETE_JOB_OPENING, requireAdmin('ADMIN'), openings.deleteJobOpening);

  // Customers (portfolio + case studies): reading is open to every admin, changes need ADMIN.
  // The logo upload parses its own larger body, after the role check.
  const C = CUSTOMER_ROUTES;
  router.get(C.LIST_CUSTOMERS, requireAdmin(), customers.listCustomers);
  router.get(C.GET_CUSTOMER, requireAdmin(), customers.getCustomer);
  router.get(C.GET_CUSTOMER_LOGO, requireAdmin(), customers.getCustomerLogo);
  router.post(C.CREATE_CUSTOMER, requireAdmin('ADMIN'), customers.createCustomer);
  router.put(C.UPDATE_CUSTOMER, requireAdmin('ADMIN'), customers.updateCustomer);
  router.patch(C.CHANGE_CUSTOMER_STATUS, requireAdmin('ADMIN'), customers.changeCustomerStatus);
  router.put(
    C.UPLOAD_CUSTOMER_LOGO,
    requireAdmin('ADMIN'),
    express.json({ limit: REQUEST_LIMITS.CUSTOMER_LOGO_BODY_MAX }),
    customers.uploadCustomerLogo
  );
  router.delete(C.REMOVE_CUSTOMER_LOGO, requireAdmin('ADMIN'), customers.removeCustomerLogo);
  router.delete(C.DELETE_CUSTOMER, requireAdmin('ADMIN'), customers.deleteCustomer);

  // One set of endpoints per form, e.g. /demo-requests/list_demo_requests.
  for (const config of SUBMISSION_TYPE_CONFIGS) {
    const routes = submissionRoutesFor(config.path, config.apiName);
    router.get(routes.LIST, requireAdmin(), submissions.listSubmissions(config));
    router.get(routes.EXPORT_CSV, requireAdmin(), submissions.exportSubmissionsCsv(config));
    router.get(routes.GET, requireAdmin(), submissions.getSubmission(config));
    router.post(routes.MARK_SEEN, requireAdmin(), dashboard.markSubmissionsSeen(config));
    router.patch(
      routes.CHANGE_STATUS,
      requireAdmin('ADMIN'),
      submissions.changeSubmissionStatus(config)
    );
    router.post(routes.SEND_REPLY, requireAdmin('ADMIN'), replies.sendReply(config));
    router.post(routes.RETRY_REPLY, requireAdmin('ADMIN'), replies.retryReply(config));
  }
  return router;
};
