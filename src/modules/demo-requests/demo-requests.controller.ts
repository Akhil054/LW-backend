import { SUBMISSION_MESSAGES } from '../../constants/messages.constants.js';
import { REFERENCE_PREFIXES } from '../../constants/reference.constants.js';
import {
  createSubmissionHandler,
  type SubmissionRouteDependencies,
} from '../../common/helpers/submission-handler.helper.js';
import type { DemoRequestService } from './demo-requests.service.js';
import { validateDemoRequest } from './demo-requests.validator.js';

export const createDemoRequestController = (
  demoRequests: DemoRequestService,
  deps: SubmissionRouteDependencies
) => ({
  createDemoRequest: createSubmissionHandler(
    {
      kind: 'demo_request',
      // Called per request so the preferred-date window always uses the current date.
      validate: (body) => validateDemoRequest(body, new Date()),
      save: demoRequests.createDemoRequest,
      referencePrefix: REFERENCE_PREFIXES.DEMO_REQUEST,
      successMessage: SUBMISSION_MESSAGES.DEMO_REQUEST_CREATED,
      duplicateMessage: SUBMISSION_MESSAGES.DEMO_REQUEST_DUPLICATE,
    },
    deps
  ),
});
