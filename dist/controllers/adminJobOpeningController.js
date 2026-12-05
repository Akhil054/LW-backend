import { ADMIN_MESSAGES } from '../constants/adminConstants.js';
import { API_MESSAGES, HTTP_STATUS } from '../constants/apiConstants.js';
import { JOB_OPENING_MESSAGES as MESSAGES } from '../constants/careerConstants.js';
import { currentAdmin } from '../middleware/adminGuards.js';
import { idSchema } from '../schemas/adminSchemas.js';
import { createJobOpeningSchema, jobOpeningContentSchema, jobOpeningStatusSchema, } from '../schemas/jobOpeningSchemas.js';
import { parseWith } from '../schemas/sharedFieldSchemas.js';
import { sendError, sendSuccess } from '../utils/response.js';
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
/** /api/v1/admin/job-openings: reading is open to every admin, changes need the ADMIN role. */
export const createAdminJobOpeningController = (openings) => {
    const sendOpening = async (res, status, message, id) => sendSuccess(res, status, message, { opening: await openings.detail(id) });
    const list = async (_req, res) => {
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items: await openings.listAll() });
    };
    const detail = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const opening = await openings.detail(id);
        if (!opening)
            return notFound(res);
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { opening });
    };
    const create = async (req, res) => {
        const input = parseWith(createJobOpeningSchema, req.body);
        if (!input.ok) {
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
        }
        await respond(res, await openings.create(input.data, currentAdmin(res).id), (id) => sendOpening(res, HTTP_STATUS.CREATED, MESSAGES.CREATED, id));
    };
    const update = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const input = parseWith(jobOpeningContentSchema, req.body);
        if (!input.ok) {
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
        }
        await respond(res, await openings.update(id, input.data, currentAdmin(res).id), () => sendOpening(res, HTTP_STATUS.OK, MESSAGES.UPDATED, id));
    };
    const changeStatus = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const input = parseWith(jobOpeningStatusSchema, req.body);
        if (!input.ok) {
            return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
        }
        await respond(res, await openings.changeStatus(id, input.data.status, currentAdmin(res).id), () => sendOpening(res, HTTP_STATUS.OK, MESSAGES.STATUS_CHANGED, id));
    };
    const remove = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        await respond(res, await openings.remove(id), () => sendSuccess(res, HTTP_STATUS.OK, MESSAGES.DELETED, null));
    };
    return { list, detail, create, update, changeStatus, remove };
};
//# sourceMappingURL=adminJobOpeningController.js.map