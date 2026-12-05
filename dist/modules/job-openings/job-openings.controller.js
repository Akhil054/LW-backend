import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { JOB_OPENING_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { idSchema } from '../admin-submissions/admin-submissions.validator.js';
import { createJobOpeningSchema, jobOpeningContentSchema, jobOpeningStatusSchema, } from './job-openings.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';
const notFound = (res) => sendError(res, HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
const readId = (req, res) => {
    const parsed = idSchema.safeParse(req.params.id);
    if (!parsed.success)
        notFound(res);
    return parsed.success ? parsed.data : undefined;
};
/** Maps a service result to the response; `onOk` sends the success body. */
const respond = async (res, result, onOk) => {
    switch (result.outcome) {
        case 'ok':
            return onOk(result.id);
        case 'invalid':
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, result.errors);
        case 'not_found':
            return notFound(res);
        case 'unchanged':
            return sendError(res, HTTP_STATUS.CONFLICT, MESSAGES.STATUS_UNCHANGED);
        case 'has_applications':
            return sendError(res, HTTP_STATUS.CONFLICT, MESSAGES.HAS_APPLICATIONS);
    }
};
/** Handlers for JOB_OPENING_ROUTES (one per endpoint, named like its URL). */
export const createAdminJobOpeningController = (openings) => {
    const sendOpening = async (res, status, message, id) => sendSuccess(res, status, message, { opening: await openings.detail(id) });
    const listJobOpenings = async (_req, res) => {
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items: await openings.listAll() });
    };
    const getJobOpening = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const opening = await openings.detail(id);
        if (!opening)
            return notFound(res);
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { opening });
    };
    const createJobOpening = async (req, res) => {
        const input = parseWith(createJobOpeningSchema, req.body);
        if (!input.ok) {
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
        }
        await respond(res, await openings.create(input.data, currentAdmin(res).id), (id) => sendOpening(res, HTTP_STATUS.CREATED, MESSAGES.CREATED, id));
    };
    const updateJobOpening = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const input = parseWith(jobOpeningContentSchema, req.body);
        if (!input.ok) {
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
        }
        await respond(res, await openings.update(id, input.data, currentAdmin(res).id), () => sendOpening(res, HTTP_STATUS.OK, MESSAGES.UPDATED, id));
    };
    const changeJobOpeningStatus = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const input = parseWith(jobOpeningStatusSchema, req.body);
        if (!input.ok) {
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
        }
        await respond(res, await openings.changeStatus(id, input.data.status, currentAdmin(res).id), () => sendOpening(res, HTTP_STATUS.OK, MESSAGES.STATUS_CHANGED, id));
    };
    const deleteJobOpening = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        await respond(res, await openings.remove(id), () => sendSuccess(res, HTTP_STATUS.OK, MESSAGES.DELETED, null));
    };
    return {
        listJobOpenings,
        getJobOpening,
        createJobOpening,
        updateJobOpening,
        changeJobOpeningStatus,
        deleteJobOpening,
    };
};
//# sourceMappingURL=job-openings.controller.js.map