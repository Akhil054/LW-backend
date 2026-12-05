import type { RequestHandler } from 'express';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { SUBMISSION_MESSAGES } from '../../constants/messages.constants.js';
import type { RateLimitSettings } from '../middleware/security.middleware.js';
import type { ValidationResult } from '../validators/shared-fields.validator.js';
import { sendError, sendSuccess } from './api-response.helper.js';
import type { Logger } from './logger.helper.js';
import { decoyReceipt, getRequestMeta, isHoneypotTriggered } from './request-meta.helper.js';
import type { SubmissionMeta, SubmissionOutcome } from './submission.helper.js';

export interface SubmissionRouteDependencies {
  logger: Logger;
  ipHashSalt?: string;
  rateLimit: RateLimitSettings;
}

export interface SubmissionHandlerOptions<T> {
  kind: 'demo_request' | 'contact_enquiry' | 'job_application';
  validate: (body: unknown) => ValidationResult<T> | Promise<ValidationResult<T>>;
  save: (input: T, meta: SubmissionMeta) => Promise<SubmissionOutcome>;
  referencePrefix: string;
  successMessage: string;
  duplicateMessage?: string;
}

/**
 * Shared flow for the public forms: honeypot → validate → save → 201 with the receipt, or 200
 * with the earlier receipt when the submission is a duplicate. Database errors reach the global
 * error handler (500, no details leaked). Only reference numbers are logged, never personal data.
 */
export const createSubmissionHandler =
  <T>(
    options: SubmissionHandlerOptions<T>,
    deps: Pick<SubmissionRouteDependencies, 'logger' | 'ipHashSalt'>
  ): RequestHandler =>
  async (req, res) => {
    if (isHoneypotTriggered(req.body)) {
      deps.logger.warn({ kind: options.kind }, 'honeypot triggered; submission discarded');
      sendSuccess(res, HTTP_STATUS.CREATED, options.successMessage, {
        ...decoyReceipt(options.referencePrefix),
        duplicate: false,
      });
      return;
    }

    const result = await options.validate(req.body);
    if (!result.ok) {
      deps.logger.info(
        { kind: options.kind, fields: result.errors.map((error) => error.field) },
        'submission rejected by validation'
      );
      sendError(res, HTTP_STATUS.BAD_REQUEST, SUBMISSION_MESSAGES.VALIDATION_FAILED, result.errors);
      return;
    }

    const { receipt, duplicate } = await options.save(
      result.data,
      getRequestMeta(req, deps.ipHashSalt)
    );
    if (duplicate) {
      deps.logger.info(
        { kind: options.kind, referenceNo: receipt.referenceNo },
        'duplicate submission; existing reference returned'
      );
      sendSuccess(res, HTTP_STATUS.OK, options.duplicateMessage ?? options.successMessage, {
        ...receipt,
        duplicate: true,
      });
      return;
    }
    deps.logger.info({ kind: options.kind, referenceNo: receipt.referenceNo }, 'submission saved');
    sendSuccess(res, HTTP_STATUS.CREATED, options.successMessage, { ...receipt, duplicate: false });
  };
