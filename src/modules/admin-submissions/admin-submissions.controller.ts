import type { RequestHandler, Response } from 'express';
import type { SubmissionHandler, SubmissionTypeConfig } from './admin-submissions.config.js';
import { ADMIN_MESSAGES, API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import {
  createListQuerySchema,
  createStatusChangeSchema,
  readListQuery,
  type ListQuery,
} from './admin-submissions.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import type { AdminSubmissionService } from './admin-submissions.service.js';
import { toCsv } from '../../common/helpers/csv.helper.js';
import { contentDisposition } from '../../common/helpers/file-download.helper.js';
import { readIdParam } from '../../common/helpers/request-params.helper.js';
import {
  sendError,
  sendInvalidInput,
  sendSuccess,
} from '../../common/helpers/api-response.helper.js';

export const createAdminSubmissionController = (submissions: AdminSubmissionService) => {
  const withQuery =
    (
      config: SubmissionTypeConfig,
      run: (query: ListQuery, res: Response) => Promise<void>
    ): RequestHandler =>
    async (req, res) => {
      const query = parseWith(createListQuerySchema(config), readListQuery(config, req.query));
      if (!query.ok) return sendInvalidInput(res, query.errors);
      await run(query.data, res);
    };

  const listSubmissions: SubmissionHandler = (config) =>
    withQuery(config, async (query, res) => {
      sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, await submissions.list(config, query));
    });

  const exportSubmissionsCsv: SubmissionHandler = (config) =>
    withQuery(config, async (query, res) => {
      const rows = await submissions.exportRows(config, query);
      const header = ['Reference', 'Name', 'Email', 'Country code', 'Phone', 'Company'];
      const csv = toCsv(
        [...header, config.category.label, 'Status', 'Received'],
        rows.map((row) => [
          row.referenceNo,
          row.fullName,
          row.email,
          row.countryCode,
          row.phoneNumber,
          row.company,
          row.category,
          row.status,
          row.createdAt,
        ])
      );
      const day = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        contentDisposition('attachment', `${config.path}-${day}.csv`)
      );
      res.send(csv);
    });

  const getSubmission: SubmissionHandler = (config) => async (req, res) => {
    const id = readIdParam(req, res, ADMIN_MESSAGES.NOT_FOUND);
    if (id === undefined) return;
    const found = await submissions.detail(config, id);
    if (!found) return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, found);
  };

  const changeSubmissionStatus: SubmissionHandler = (config) => async (req, res) => {
    const id = readIdParam(req, res, ADMIN_MESSAGES.NOT_FOUND);
    if (id === undefined) return;
    const input = parseWith(createStatusChangeSchema(config), req.body);
    if (!input.ok) return sendInvalidInput(res, input.errors);
    const outcome = await submissions.changeStatus(config, id, input.data, currentAdmin(res).id);
    if (outcome === 'not_found')
      return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
    if (outcome === 'unchanged')
      return sendError(res, HTTP_STATUS.CONFLICT, ADMIN_MESSAGES.STATUS_UNCHANGED);
    sendSuccess(res, HTTP_STATUS.OK, ADMIN_MESSAGES.STATUS_CHANGED, { status: input.data.status });
  };

  return {
    listSubmissions,
    exportSubmissionsCsv,
    getSubmission,
    changeSubmissionStatus,
  };
};
