import { Router } from 'express';
import {
  API_ROUTES,
  PUBLIC_CUSTOMER_LOGO_MAX_AGE_SECONDS,
  PUBLIC_CUSTOMERS_MAX_AGE_SECONDS,
} from '../../constants/api.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import type { CustomerService } from './customers.service.js';
import { sendCustomerLogo } from './customers.controller.js';
import { sendSuccess } from '../../common/helpers/api-response.helper.js';

/**
 * Public endpoints the website's /customers pages read:
 * GET /customers/list_published_customers: published customers with their case studies.
 * GET /customers/get_customer_logo/:slug: a published customer's logo image.
 */
export const createCustomerRouter = (customers: CustomerService): Router => {
  const router = Router();

  router.get(API_ROUTES.LIST_PUBLISHED_CUSTOMERS, async (_req, res) => {
    const items = await customers.listPublished();
    res.setHeader('Cache-Control', `public, max-age=${PUBLIC_CUSTOMERS_MAX_AGE_SECONDS}`);
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items });
  });

  router.get(API_ROUTES.GET_PUBLISHED_CUSTOMER_LOGO, async (req, res) => {
    const logo = await customers.publishedLogo(req.params.slug);
    if (logo) {
      res.setHeader('Cache-Control', `public, max-age=${PUBLIC_CUSTOMER_LOGO_MAX_AGE_SECONDS}`);
    }
    sendCustomerLogo(res, logo);
  });

  return router;
};
