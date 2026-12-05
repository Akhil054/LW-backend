import { GENERAL_APPLICATION_TITLE } from '../../constants/career.constants.js';
import type { Database } from '../../database/client.js';
import {
  metaColumns,
  toReceipt,
  type SubmissionMeta,
  type SubmissionOutcome,
} from '../../common/helpers/submission.helper.js';
import type { ApplicationRole } from '../job-openings/job-openings.service.js';
import { createJobApplicationRepository } from './job-applications.repository.js';
import type { JobApplicationInput } from './job-applications.validator.js';

/** A valid application plus the opening it is for (null for a general application). */
export type ResolvedJobApplication = JobApplicationInput & { role: ApplicationRole };

export const createJobApplicationService = (db: Database) => {
  const jobApplications = createJobApplicationRepository(db);

  return {
    async createJobApplication(
      input: ResolvedJobApplication,
      meta: SubmissionMeta
    ): Promise<SubmissionOutcome> {
      const row = await jobApplications.insert({
        fullName: input.fullName,
        email: input.email,
        countryCode: input.countryCode,
        phoneNumber: input.phoneNumber,
        jobSlug: input.jobSlug,
        jobOpeningId: input.role?.id ?? null,
        jobTitle: input.role?.title ?? GENERAL_APPLICATION_TITLE,
        resumeFileName: input.resume.fileName,
        resumeMimeType: input.resume.mimeType,
        resumeSizeBytes: input.resume.sizeBytes,
        resumeData: input.resume.data,
        ...metaColumns(meta, input.sourcePage),
      });
      return { receipt: toReceipt(row), duplicate: false };
    },

    findResume: (id: number) => jobApplications.findResume(id),
  };
};

export type JobApplicationService = ReturnType<typeof createJobApplicationService>;
