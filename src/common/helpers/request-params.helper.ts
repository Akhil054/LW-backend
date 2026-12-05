import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { idSchema } from '../validators/shared-fields.validator.js';
import { sendError } from './api-response.helper.js';

/** Reads a numeric route parameter; anything else answers 404 (the resource cannot exist). */
export const readIdParam = (
  req: Request,
  res: Response,
  notFoundMessage: string,
  name = 'id'
): number | undefined => {
  const parsed = idSchema.safeParse(req.params[name]);
  if (!parsed.success) sendError(res, HTTP_STATUS.NOT_FOUND, notFoundMessage);
  return parsed.success ? parsed.data : undefined;
};
