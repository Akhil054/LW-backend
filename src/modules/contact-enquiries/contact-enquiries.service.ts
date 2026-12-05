import type { Database } from '../../database/client.js';
import {
  metaColumns,
  toReceipt,
  type SubmissionMeta,
  type SubmissionOutcome,
} from '../../common/helpers/submission.helper.js';
import { createContactEnquiryRepository } from './contact-enquiries.repository.js';
import type { ContactEnquiryInput } from './contact-enquiries.validator.js';

export const createContactEnquiryService = (db: Database) => {
  const contactEnquiries = createContactEnquiryRepository(db);

  return {
    async createContactEnquiry(
      input: ContactEnquiryInput,
      meta: SubmissionMeta
    ): Promise<SubmissionOutcome> {
      const row = await contactEnquiries.insert({
        fullName: input.fullName,
        email: input.email,
        countryCode: input.countryCode,
        phoneNumber: input.phoneNumber,
        companyName: input.companyName ?? null,
        enquiryType: input.enquiryType,
        subject: input.subject,
        message: input.message,
        ...metaColumns(meta, input.sourcePage),
      });
      return { receipt: toReceipt(row), duplicate: false };
    },
  };
};

export type ContactEnquiryService = ReturnType<typeof createContactEnquiryService>;
