import express, { Router } from 'express';
import { API_ROUTES, REQUEST_LIMITS } from '../../constants/api.constants.js';
import { requireJson } from '../../common/middleware/require-json.middleware.js';
import { createRateLimit } from '../../common/middleware/security.middleware.js';
import type { SubmissionRouteDependencies } from '../../common/helpers/submission-handler.helper.js';
import type { JobOpeningService } from '../job-openings/job-openings.service.js';
import { createJobApplicationController } from './job-applications.controller.js';
import type { JobApplicationService } from './job-applications.service.js';

export const createJobApplicationRouter = (
  jobApplications: JobApplicationService,
  jobOpenings: JobOpeningService,
  deps: SubmissionRouteDependencies
): Router => {
  const controller = createJobApplicationController(jobApplications, jobOpenings, deps);
  const router = Router();
  router.post(
    API_ROUTES.JOB_APPLICATIONS,
    createRateLimit(deps.rateLimit, deps.logger, 'job_application'),
    requireJson,
    express.json({ limit: REQUEST_LIMITS.JOB_APPLICATION_BODY_MAX }),
    controller.createJobApplication
  );
  return router;
};
