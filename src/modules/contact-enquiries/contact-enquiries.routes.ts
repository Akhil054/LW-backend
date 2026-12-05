import { Router } from 'express';
import { API_ROUTES } from '../../constants/api.constants.js';
import { requireJson } from '../../common/middleware/require-json.middleware.js';
import { createRateLimit } from '../../common/middleware/security.middleware.js';
import type { SubmissionRouteDependencies } from '../../common/helpers/submission-handler.helper.js';
import { createContactEnquiryController } from './contact-enquiries.controller.js';
import type { ContactEnquiryService } from './contact-enquiries.service.js';

export const createContactEnquiryRouter = (
  contactEnquiries: ContactEnquiryService,
  deps: SubmissionRouteDependencies
): Router => {
  const controller = createContactEnquiryController(contactEnquiries, deps);
  const router = Router();
  router.post(
    API_ROUTES.CONTACT_ENQUIRIES,
    createRateLimit(deps.rateLimit, deps.logger, 'contact_enquiry'),
    requireJson,
    controller.createContactEnquiry
  );
  return router;
};
