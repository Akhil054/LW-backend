import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { currentAdmin } from '../../common/guards/admin.guard.js';
import {
  sendError,
  sendInvalidInput,
  sendSuccess,
} from '../../common/helpers/api-response.helper.js';
import { readIdParam } from '../../common/helpers/request-params.helper.js';
import { parseWith } from '../../common/validators/shared-fields.validator.js';
import type { SubmissionHandler } from '../admin-submissions/admin-submissions.config.js';
import type { ReplyService } from './admin-replies.service.js';
import { replySchema } from './admin-replies.validator.js';

const replyMessage = (emailStatus: string) =>
  emailStatus === 'SENT' ? ADMIN_MESSAGES.REPLY_SENT : ADMIN_MESSAGES.REPLY_FAILED;

export const createAdminReplyController = (replies: ReplyService) => {
  const sendReply: SubmissionHandler = (config) => async (req, res) => {
    const id = readIdParam(req, res, ADMIN_MESSAGES.NOT_FOUND);
    if (id === undefined) return;
    const input = parseWith(replySchema, req.body);
    if (!input.ok) return sendInvalidInput(res, input.errors);
    const stored = await replies.send(config, id, input.data, currentAdmin(res).id);
    if (!stored) return sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.NOT_FOUND);
    sendSuccess(res, HTTP_STATUS.CREATED, replyMessage(stored.emailStatus), { reply: stored });
  };

  const retryReply: SubmissionHandler = (config) => async (req, res) => {
    const id = readIdParam(req, res, ADMIN_MESSAGES.NOT_FOUND);
    const replyId =
      id === undefined ? undefined : readIdParam(req, res, ADMIN_MESSAGES.NOT_FOUND, 'replyId');
    if (id === undefined || replyId === undefined) return;
    const result = await replies.retry(config, id, replyId, currentAdmin(res).id);
    if ('error' in result) {
      return result.error === 'not_found'
        ? sendError(res, HTTP_STATUS.NOT_FOUND, ADMIN_MESSAGES.REPLY_NOT_FOUND)
        : sendError(res, HTTP_STATUS.CONFLICT, ADMIN_MESSAGES.REPLY_ALREADY_SENT);
    }
    sendSuccess(res, HTTP_STATUS.OK, replyMessage(result.reply?.emailStatus ?? ''), result);
  };

  return { sendReply, retryReply };
};
