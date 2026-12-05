import express, { Router } from 'express';
import { API_ROUTES, REQUEST_LIMITS } from '../../constants/api.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { REFERENCE_PREFIXES } from '../../constants/reference.constants.js';
import { SUBMISSION_MESSAGES } from '../../constants/messages.constants.js';
import { requireJson } from '../../common/middleware/require-json.middleware.js';
import { createRateLimit, } from '../../common/middleware/security.middleware.js';
import { validateContactEnquiry } from './submissions.contact-enquiry.validator.js';
import { validateDemoRequest } from './submissions.demo-request.validator.js';
import { attachApplicationRole, validateJobApplication, } from './submissions.job-application.validator.js';
import { decoyReceipt, getRequestMeta, isHoneypotTriggered, } from '../../common/helpers/request-meta.helper.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';
/**
 * Shared flow for both forms: honeypot → validate → save → 201 with the receipt, or 200 with the
 * earlier receipt when the submission is a duplicate.
 * Database errors propagate to the global error handler (500, no details leaked).
 * Only reference numbers are logged, never personal data.
 */
const createSubmissionHandler = (options, deps) => async (req, res) => {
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
        deps.logger.info({ kind: options.kind, fields: result.errors.map((error) => error.field) }, 'submission rejected by validation');
        sendError(res, HTTP_STATUS.BAD_REQUEST, SUBMISSION_MESSAGES.VALIDATION_FAILED, result.errors);
        return;
    }
    const { receipt, duplicate } = await options.save(result.data, getRequestMeta(req, deps.ipHashSalt));
    if (duplicate) {
        deps.logger.info({ kind: options.kind, referenceNo: receipt.referenceNo }, 'duplicate submission; existing reference returned');
        sendSuccess(res, HTTP_STATUS.OK, options.duplicateMessage ?? options.successMessage, {
            ...receipt,
            duplicate: true,
        });
        return;
    }
    deps.logger.info({ kind: options.kind, referenceNo: receipt.referenceNo }, 'submission saved');
    sendSuccess(res, HTTP_STATUS.CREATED, options.successMessage, { ...receipt, duplicate: false });
};
export const createSubmissionRouter = (deps) => {
    const router = Router();
    router.post(API_ROUTES.DEMO_REQUESTS, createRateLimit(deps.rateLimit, deps.logger, 'demo_request'), requireJson, createSubmissionHandler({
        kind: 'demo_request',
        // Called per request so the preferred-date window always uses the current date.
        validate: (body) => validateDemoRequest(body, new Date()),
        save: deps.service.createDemoRequest,
        referencePrefix: REFERENCE_PREFIXES.DEMO_REQUEST,
        successMessage: SUBMISSION_MESSAGES.DEMO_REQUEST_CREATED,
        duplicateMessage: SUBMISSION_MESSAGES.DEMO_REQUEST_DUPLICATE,
    }, deps));
    router.post(API_ROUTES.CONTACT_ENQUIRIES, createRateLimit(deps.rateLimit, deps.logger, 'contact_enquiry'), requireJson, createSubmissionHandler({
        kind: 'contact_enquiry',
        validate: validateContactEnquiry,
        save: deps.service.createContactEnquiry,
        referencePrefix: REFERENCE_PREFIXES.CONTACT_ENQUIRY,
        successMessage: SUBMISSION_MESSAGES.CONTACT_ENQUIRY_CREATED,
    }, deps));
    router.post(API_ROUTES.JOB_APPLICATIONS, createRateLimit(deps.rateLimit, deps.logger, 'job_application'), requireJson, express.json({ limit: REQUEST_LIMITS.JOB_APPLICATION_BODY_MAX }), createSubmissionHandler({
        kind: 'job_application',
        validate: (body) => attachApplicationRole(validateJobApplication(body), deps.jobOpenings.resolveApplicationRole),
        save: deps.service.createJobApplication,
        referencePrefix: REFERENCE_PREFIXES.JOB_APPLICATION,
        successMessage: SUBMISSION_MESSAGES.JOB_APPLICATION_CREATED,
    }, deps));
    return router;
};
//# sourceMappingURL=submissions.routes.js.map