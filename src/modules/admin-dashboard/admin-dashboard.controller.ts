import type { RequestHandler } from 'express';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import { sendSuccess } from '../../common/helpers/api-response.helper.js';
import type { SubmissionHandler } from '../admin-submissions/admin-submissions.config.js';
import type { AdminDashboardService } from './admin-dashboard.service.js';

export const createAdminDashboardController = (dashboard: AdminDashboardService) => {
  const getDashboardSummary: RequestHandler = async (_req, res) => {
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, {
      types: await dashboard.summary(currentAdmin(res).id),
    });
  };

  /** Marks the list as read for this admin (clears its sidebar count). Allowed for VIEWER too. */
  const markSubmissionsSeen: SubmissionHandler = (config) => async (_req, res) => {
    await dashboard.markSeen(config, currentAdmin(res).id);
    sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, null);
  };

  return { getDashboardSummary, markSubmissionsSeen };
};
