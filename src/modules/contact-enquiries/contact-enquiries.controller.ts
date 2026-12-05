import { SUBMISSION_MESSAGES } from '../../constants/messages.constants.js';
import { REFERENCE_PREFIXES } from '../../constants/reference.constants.js';
import {
  createSubmissionHandler,
  type SubmissionRouteDependencies,
} from '../../common/helpers/submission-handler.helper.js';
import type { ContactEnquiryService } from './contact-enquiries.service.js';
import { validateContactEnquiry } from './contact-enquiries.validator.js';

export const createContactEnquiryController = (
  contactEnquiries: ContactEnquiryService,
  deps: SubmissionRouteDependencies
) => ({
  createContactEnquiry: createSubmissionHandler(
    {
      kind: 'contact_enquiry',
      validate: validateContactEnquiry,
      save: contactEnquiries.createContactEnquiry,
      referencePrefix: REFERENCE_PREFIXES.CONTACT_ENQUIRY,
      successMessage: SUBMISSION_MESSAGES.CONTACT_ENQUIRY_CREATED,
    },
    deps
  ),
});
