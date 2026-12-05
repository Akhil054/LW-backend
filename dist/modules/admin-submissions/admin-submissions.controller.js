import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { createListQuerySchema, createStatusChangeSchema, idSchema, readListQuery, replySchema, } from './admin-submissions.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import { toCsv } from '../../common/helpers/csv.helper.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';
/** Reads a numeric route parameter; anything else is a 404 (the resource cannot exist). */
const readId = (req, res, name = 'id') => {
    const parsed = idSchema.safeParse(req.params[name]);
    if (!parsed.success)
        sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
    return parsed.success ? parsed.data : undefined;
};
const badRequest = (res, errors) => sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, errors);
/** Content-Disposition with a safe ASCII fallback name plus the exact UTF-8 name. */
const disposition = (type, fileName) => `${type}; filename="${fileName.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
const attachment = (fileName) => disposition('attachment', fileName);
export const createAdminSubmissionController = (submissions, replies) => {
    const withQuery = (config, run) => async (req, res) => {
        const query = parseWith(createListQuerySchema(config), readListQuery(config, req.query));
        if (!query.ok)
            return badRequest(res, query.errors);
        await run(query.data, res);
    };
    const listSubmissions = (config) => withQuery(config, async (query, res) => {
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, await submissions.list(config, query));
    });
    const exportSubmissionsCsv = (config) => withQuery(config, async (query, res) => {
        const rows = await submissions.exportRows(config, query);
        const header = ['Reference', 'Name', 'Email', 'Country code', 'Phone', 'Company'];
        const csv = toCsv([...header, config.category.label, 'Status', 'Received'], rows.map((row) => [
            row.referenceNo,
            row.fullName,
            row.email,
            row.countryCode,
            row.phoneNumber,
            row.company,
            row.category,
            row.status,
            row.createdAt,
        ]));
        const day = new Date().toISOString().slice(0, 10);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', attachment(`${config.path}-${day}.csv`));
        res.send(csv);
    });
    const getSubmission = (config) => async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const found = await submissions.detail(config, id);
        if (!found)
            return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, found);
    };
    const changeSubmissionStatus = (config) => async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const input = parseWith(createStatusChangeSchema(config), req.body);
        if (!input.ok)
            return badRequest(res, input.errors);
        const outcome = await submissions.changeStatus(config, id, input.data, currentAdmin(res).id);
        if (outcome === 'not_found')
            return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
        if (outcome === 'unchanged')
            return sendError(res, HTTP_STATUS.CONFLICT, ADMIN_MESSAGES.STATUS_UNCHANGED);
        sendSuccess(res, HTTP_STATUS.OK, ADMIN_MESSAGES.STATUS_CHANGED, { status: input.data.status });
    };
    const replyMessage = (emailStatus) => emailStatus === 'SENT' ? ADMIN_MESSAGES.REPLY_SENT : ADMIN_MESSAGES.REPLY_FAILED;
    const sendReply = (config) => async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const input = parseWith(replySchema, req.body);
        if (!input.ok)
            return badRequest(res, input.errors);
        const stored = await replies.send(config, id, input.data, currentAdmin(res).id);
        if (!stored)
            return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
        sendSuccess(res, HTTP_STATUS.CREATED, replyMessage(stored.emailStatus), { reply: stored });
    };
    const retryReply = (config) => async (req, res) => {
        const id = readId(req, res);
        const replyId = id === undefined ? undefined : readId(req, res, 'replyId');
        if (id === undefined || replyId === undefined)
            return;
        const result = await replies.retry(config, id, replyId, currentAdmin(res).id);
        if ('error' in result) {
            return result.error === 'not_found'
                ? sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.REPLY_NOT_FOUND)
                : sendError(res, HTTP_STATUS.CONFLICT, ADMIN_MESSAGES.REPLY_ALREADY_SENT);
        }
        sendSuccess(res, HTTP_STATUS.OK, replyMessage(result.reply?.emailStatus ?? ''), result);
    };
    const downloadResume = async (req, res) => {
        const id = readId(req, res);
        if (id === undefined)
            return;
        const file = await submissions.findResume(id);
        if (!file)
            return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
        // ?view=1 opens a PDF in the browser tab. Its built-in PDF viewer does not run under the API's
        // "default-src 'none'" policy, so that header is dropped for this one response. The file's
        // type was verified by its content on upload; DOC/DOCX always download.
        const view = req.query.view === '1' && file.mimeType === 'application/pdf';
        if (view)
            res.removeHeader('Content-Security-Policy');
        res.setHeader('Content-Type', file.mimeType);
        res.setHeader('Content-Disposition', disposition(view ? 'inline' : 'attachment', file.fileName));
        res.send(file.data);
    };
    /** Marks the list as read for this admin (clears its sidebar count). Allowed for VIEWER too. */
    const markSubmissionsSeen = (config) => async (_req, res) => {
        await submissions.markSeen(config, currentAdmin(res).id);
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, null);
    };
    const getDashboardSummary = async (_req, res) => {
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, {
            types: await submissions.dashboard(currentAdmin(res).id),
        });
    };
    return {
        listSubmissions,
        exportSubmissionsCsv,
        getSubmission,
        changeSubmissionStatus,
        sendReply,
        retryReply,
        downloadResume,
        markSubmissionsSeen,
        getDashboardSummary,
    };
};
//# sourceMappingURL=admin-submissions.controller.js.map