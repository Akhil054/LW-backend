import type { Response } from 'express';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';

export interface FieldError {
  field: string;
  message: string;
}

export const sendSuccess = <T>(res: Response, status: number, message: string, data: T) =>
  res.status(status).json({ success: true, message, data });

export const sendError = (res: Response, status: number, message: string, errors?: FieldError[]) =>
  res
    .status(status)
    .json(
      errors && errors.length > 0
        ? { success: false, message, errors }
        : { success: false, message }
    );

export const sendInvalidInput = (res: Response, errors: FieldError[]) =>
  sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, errors);
