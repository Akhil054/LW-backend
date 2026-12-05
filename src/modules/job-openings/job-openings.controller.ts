import type { Request, RequestHandler, Response } from 'express';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { JOB_OPENING_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { readIdParam } from '../../common/helpers/request-params.helper.js';
import {
  createJobOpeningSchema,
  jobOpeningContentSchema,
  jobOpeningStatusSchema,
} from './job-openings.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import type { JobOpeningResult, JobOpeningService } from './job-openings.service.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';

const notFound = (res: Response) => sendError(res, HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

const readId = (req: Request, res: Response) => readIdParam(req, res, MESSAGES.NOT_FOUND);

/** Maps a service result to the response; `onOk` sends the success body. */
const respond = async (res: Response, result: JobOpeningResult, onOk: (id: number) => unknown) => {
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
export const createAdminJobOpeningController = (openings: JobOpeningService) => {
  const sendOpening = async (res: Response, status: number, message: string, id: number) =>
    sendSuccess(res, status, message, { opening: await openings.detail(id) });

  const listJobOpenings: RequestHandler = async (_req, res) => {
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items: await openings.listAll() });
  };

  const getJobOpening: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const opening = await openings.detail(id);
    if (!opening) return notFound(res);
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { opening });
  };

  const createJobOpening: RequestHandler = async (req, res) => {
    const input = parseWith(createJobOpeningSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(res, await openings.create(input.data, currentAdmin(res).id), (id) =>
      sendOpening(res, HTTP_STATUS.CREATED, MESSAGES.CREATED, id)
    );
  };

  const updateJobOpening: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const input = parseWith(jobOpeningContentSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(res, await openings.update(id, input.data, currentAdmin(res).id), () =>
      sendOpening(res, HTTP_STATUS.OK, MESSAGES.UPDATED, id)
    );
  };

  const changeJobOpeningStatus: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const input = parseWith(jobOpeningStatusSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(
      res,
      await openings.changeStatus(id, input.data.status, currentAdmin(res).id),
      () => sendOpening(res, HTTP_STATUS.OK, MESSAGES.STATUS_CHANGED, id)
    );
  };

  const deleteJobOpening: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    await respond(res, await openings.remove(id), () =>
      sendSuccess(res, HTTP_STATUS.OK, MESSAGES.DELETED, null)
    );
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
