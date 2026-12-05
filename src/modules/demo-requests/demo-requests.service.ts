import { DUPLICATE_WINDOW_HOURS } from '../../constants/reference.constants.js';
import type { Database } from '../../database/client.js';
import {
  metaColumns,
  toReceipt,
  type SubmissionMeta,
  type SubmissionOutcome,
} from '../../common/helpers/submission.helper.js';
import { createDemoRequestRepository } from './demo-requests.repository.js';
import type { DemoRequestInput } from './demo-requests.validator.js';

export const createDemoRequestService = (db: Database) => ({
  /**
   * Saves a demo request unless the same email asked about the same product or service within
   * DUPLICATE_WINDOW_HOURS.DEMO_REQUEST; then the earlier receipt is returned instead.
   */
  createDemoRequest: (input: DemoRequestInput, meta: SubmissionMeta): Promise<SubmissionOutcome> =>
    db.transaction(async (tx) => {
      const demos = createDemoRequestRepository(tx);
      await demos.lockKey(`${input.workEmail}|${input.productSlug}`);
      const existing = await demos.findRecent(
        input.workEmail,
        input.productSlug,
        DUPLICATE_WINDOW_HOURS.DEMO_REQUEST
      );
      if (existing) return { receipt: toReceipt(existing), duplicate: true };
      const row = await demos.insert({
        fullName: input.fullName,
        companyName: input.companyName,
        workEmail: input.workEmail,
        productSlug: input.productSlug,
        countryCode: input.countryCode ?? null,
        phoneNumber: input.phoneNumber ?? null,
        preferredDate: input.preferredDate ?? null,
        businessRequirements: input.businessRequirements ?? null,
        additionalComments: input.additionalComments ?? null,
        ...metaColumns(meta, input.sourcePage),
      });
      return { receipt: toReceipt(row), duplicate: false };
    }),
});

export type DemoRequestService = ReturnType<typeof createDemoRequestService>;
