import type { ErrorRequestHandler, RequestHandler } from 'express';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { describeError, type Logger } from '../helpers/logger.helper.js';
import { sendError } from '../helpers/api-response.helper.js';

interface BodyParserError extends Error {
  type?: string;
  status?: number;
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, HTTP_STATUS.NOT_FOUND, API_MESSAGES.NOT_FOUND);
};

/** Maps body-parser failures to the contract's 400/413 and hides everything else behind a 500. */
export const createErrorHandler =
  (logger: Logger): ErrorRequestHandler =>
  (error: BodyParserError, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error.type === 'entity.parse.failed') {
      sendError(res, HTTP_STATUS.BAD_REQUEST, API_MESSAGES.BAD_JSON);
      return;
    }
    if (error.type === 'entity.too.large') {
      sendError(res, HTTP_STATUS.PAYLOAD_TOO_LARGE, API_MESSAGES.PAYLOAD_TOO_LARGE);
      return;
    }
    (req.log ?? logger).error(
      { ...describeError(error), method: req.method, path: req.path },
      'unhandled error'
    );
    sendError(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, API_MESSAGES.SERVER_ERROR);
  };
