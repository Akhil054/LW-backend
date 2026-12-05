import type { Request, RequestHandler, Response } from 'express';
import {
  ADMIN_MESSAGES,
  API_MESSAGES,
  CUSTOMER_MESSAGES as MESSAGES,
} from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { readIdParam } from '../../common/helpers/request-params.helper.js';
import {
  createCustomerSchema,
  customerContentSchema,
  customerLogoSchema,
  customerStatusSchema,
} from './customers.validator.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import type { CustomerResult, CustomerService } from './customers.service.js';
import { sendError, sendSuccess } from '../../common/helpers/api-response.helper.js';

const notFound = (res: Response) => sendError(res, HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

const readId = (req: Request, res: Response) => readIdParam(req, res, MESSAGES.NOT_FOUND);

/** Sends a logo image, or 404 when there is none. Shared by the admin and public endpoints. */
export const sendCustomerLogo = (
  res: Response,
  logo: { data: Buffer; mimeType: string } | undefined
) => {
  if (!logo) return sendError(res, HTTP_STATUS.NOT_FOUND, MESSAGES.LOGO_NOT_FOUND);
  res.setHeader('Content-Type', logo.mimeType);
  res.send(logo.data);
};

/** Maps a service result to the response; `onOk` sends the success body. */
const respond = async (res: Response, result: CustomerResult, onOk: (id: number) => unknown) => {
  switch (result.outcome) {
    case 'ok':
      return onOk(result.id);
    case 'not_found':
      return notFound(res);
    case 'unchanged':
      return sendError(res, HTTP_STATUS.CONFLICT, MESSAGES.STATUS_UNCHANGED);
    case 'published':
      return sendError(res, HTTP_STATUS.CONFLICT, MESSAGES.PUBLISHED_CANNOT_DELETE);
  }
};

/** Handlers for CUSTOMER_ROUTES (one per endpoint, named like its URL). */
export const createAdminCustomerController = (customers: CustomerService) => {
  const sendCustomer = async (res: Response, status: number, message: string, id: number) =>
    sendSuccess(res, status, message, { customer: await customers.detail(id) });

  const listCustomers: RequestHandler = async (_req, res) => {
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items: await customers.listAll() });
  };

  const getCustomer: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const customer = await customers.detail(id);
    if (!customer) return notFound(res);
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { customer });
  };

  const createCustomer: RequestHandler = async (req, res) => {
    const input = parseWith(createCustomerSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(res, await customers.create(input.data, currentAdmin(res).id), (id) =>
      sendCustomer(res, HTTP_STATUS.CREATED, MESSAGES.CREATED, id)
    );
  };

  const updateCustomer: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const input = parseWith(customerContentSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(res, await customers.update(id, input.data, currentAdmin(res).id), () =>
      sendCustomer(res, HTTP_STATUS.OK, MESSAGES.UPDATED, id)
    );
  };

  const changeCustomerStatus: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const input = parseWith(customerStatusSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(
      res,
      await customers.changeStatus(id, input.data.status, currentAdmin(res).id),
      () => sendCustomer(res, HTTP_STATUS.OK, MESSAGES.STATUS_CHANGED, id)
    );
  };

  const uploadCustomerLogo: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    const input = parseWith(customerLogoSchema, req.body);
    if (!input.ok) {
      return sendError(res, HTTP_STATUS.BAD_REQUEST, ADMIN_MESSAGES.INVALID_INPUT, input.errors);
    }
    await respond(res, await customers.uploadLogo(id, input.data, currentAdmin(res).id), () =>
      sendCustomer(res, HTTP_STATUS.OK, MESSAGES.LOGO_UPLOADED, id)
    );
  };

  const removeCustomerLogo: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    await respond(res, await customers.removeLogo(id, currentAdmin(res).id), () =>
      sendCustomer(res, HTTP_STATUS.OK, MESSAGES.LOGO_REMOVED, id)
    );
  };

  const getCustomerLogo: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    sendCustomerLogo(res, await customers.logo(id));
  };

  const deleteCustomer: RequestHandler = async (req, res) => {
    const id = readId(req, res);
    if (id === undefined) return;
    await respond(res, await customers.remove(id), () =>
      sendSuccess(res, HTTP_STATUS.OK, MESSAGES.DELETED, null)
    );
  };

  return {
    listCustomers,
    getCustomer,
    createCustomer,
    updateCustomer,
    changeCustomerStatus,
    uploadCustomerLogo,
    removeCustomerLogo,
    getCustomerLogo,
    deleteCustomer,
  };
};
