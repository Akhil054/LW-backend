import type { RequestHandler } from 'express';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { ADMIN_MESSAGES, SUBMISSION_MESSAGES } from '../../constants/messages.constants.js';
import { REFERENCE_PREFIXES } from '../../constants/reference.constants.js';
import { sendError } from '../../common/helpers/api-response.helper.js';
import { contentDisposition } from '../../common/helpers/file-download.helper.js';
import { readIdParam } from '../../common/helpers/request-params.helper.js';
import {
  createSubmissionHandler,
  type SubmissionRouteDependencies,
} from '../../common/helpers/submission-handler.helper.js';
import type { JobOpeningService } from '../job-openings/job-openings.service.js';
import type { JobApplicationService } from './job-applications.service.js';
import { attachApplicationRole, validateJobApplication } from './job-applications.validator.js';

export const createJobApplicationController = (
  jobApplications: JobApplicationService,
  jobOpenings: JobOpeningService,
  deps: SubmissionRouteDependencies
) => ({
  createJobApplication: createSubmissionHandler(
    {
      kind: 'job_application',
      validate: (body) =>
        attachApplicationRole(validateJobApplication(body), jobOpenings.resolveApplicationRole),
      save: jobApplications.createJobApplication,
      referencePrefix: REFERENCE_PREFIXES.JOB_APPLICATION,
      successMessage: SUBMISSION_MESSAGES.JOB_APPLICATION_CREATED,
    },
    deps
  ),
});

export const createJobApplicationAdminController = (jobApplications: JobApplicationService) => {
  const downloadResume: RequestHandler = async (req, res) => {
    const id = readIdParam(req, res, ADMIN_MESSAGES.NOT_FOUND);
    if (id === undefined) return;
    const file = await jobApplications.findResume(id);
    if (!file) return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
    // ?view=1 opens a PDF in the browser tab. Its built-in PDF viewer does not run under the API's
    // "default-src 'none'" policy, so that header is dropped for this one response. The file's
    // type was verified by its content on upload; DOC/DOCX always download.
    const view = req.query.view === '1' && file.mimeType === 'application/pdf';
    if (view) res.removeHeader('Content-Security-Policy');
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      contentDisposition(view ? 'inline' : 'attachment', file.fileName)
    );
    res.send(file.data);
  };

  return { downloadResume };
};
