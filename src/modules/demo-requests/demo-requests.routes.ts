import { Router } from 'express';
import { API_ROUTES } from '../../constants/api.constants.js';
import { requireJson } from '../../common/middleware/require-json.middleware.js';
import { createRateLimit } from '../../common/middleware/security.middleware.js';
import type { SubmissionRouteDependencies } from '../../common/helpers/submission-handler.helper.js';
import { createDemoRequestController } from './demo-requests.controller.js';
import type { DemoRequestService } from './demo-requests.service.js';

export const createDemoRequestRouter = (
  demoRequests: DemoRequestService,
  deps: SubmissionRouteDependencies
): Router => {
  const controller = createDemoRequestController(demoRequests, deps);
  const router = Router();
  router.post(
    API_ROUTES.DEMO_REQUESTS,
    createRateLimit(deps.rateLimit, deps.logger, 'demo_request'),
    requireJson,
    controller.createDemoRequest
  );
  return router;
};
