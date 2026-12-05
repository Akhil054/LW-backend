import { Router } from 'express';
import { API_ROUTES, PUBLIC_JOBS_MAX_AGE_SECONDS } from '../../constants/api.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import type { JobOpeningService } from './job-openings.service.js';
import { sendSuccess } from '../../common/helpers/api-response.helper.js';

/**
 * GET /jobs/list_open_jobs: the openings the website's /careers page lists (published, deadline
 * not passed).
 */
export const createJobRouter = (jobOpenings: JobOpeningService): Router => {
  const router = Router();
  router.get(API_ROUTES.LIST_OPEN_JOBS, async (_req, res) => {
    const items = await jobOpenings.listOpen();
    res.setHeader('Cache-Control', `public, max-age=${PUBLIC_JOBS_MAX_AGE_SECONDS}`);
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items });
  });
  return router;
};
