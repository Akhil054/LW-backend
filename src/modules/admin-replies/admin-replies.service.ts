import type { SubmissionTypeConfig } from '../admin-submissions/admin-submissions.config.js';
import { ADMIN_LIMITS, type EmailStatus } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { CONTACTED_STATUS, INITIAL_STATUS } from '../../constants/reference.constants.js';
import type { Database, Executor } from '../../database/client.js';
import {
  createSubmissionRepository,
  type ReplyTarget,
} from '../admin-submissions/admin-submissions.repository.js';
import { applyStatusChange } from '../admin-submissions/admin-submissions.service.js';
import { createReplyRepository } from './admin-replies.repository.js';
import { buildAdminReplyEmail } from './admin-replies.template.js';
import type { ReplyInput } from './admin-replies.validator.js';
import { describeError, type Logger } from '../../common/helpers/logger.helper.js';
import type { Mailer } from '../../integrations/mail/mailer.js';

export interface ReplyDependencies {
  db: Database;
  mailer: Mailer;
  logger: Logger;
  mailFrom: string;
  mailReplyTo: string;
}

interface EmailOutcome {
  emailStatus: EmailStatus;
  emailError: string | null;
}

export const createReplyService = ({
  db,
  mailer,
  logger,
  mailFrom,
  mailReplyTo,
}: ReplyDependencies) => {
  const submissions = createSubmissionRepository(db);
  const replies = createReplyRepository(db);

  const deliver = async (
    config: SubmissionTypeConfig,
    id: number,
    target: ReplyTarget,
    reply: ReplyInput
  ): Promise<EmailOutcome> => {
    const message = buildAdminReplyEmail({
      ...reply,
      to: target.email,
      from: mailFrom,
      replyTo: mailReplyTo,
      recipientName: target.fullName,
      referenceNo: target.referenceNo,
    });
    try {
      await mailer.send(message);
      return { emailStatus: 'SENT', emailError: null };
    } catch (error) {
      logger.warn({ type: config.type, id, ...describeError(error) }, 'reply email failed');
      const detail = error instanceof Error ? error.message : String(error);
      return { emailStatus: 'FAILED', emailError: detail.slice(0, ADMIN_LIMITS.EMAIL_ERROR_MAX) };
    }
  };

  const markContacted = (tx: Executor, config: SubmissionTypeConfig, id: number, adminId: number) =>
    applyStatusChange(tx, config, id, {
      toStatus: CONTACTED_STATUS,
      onlyFrom: INITIAL_STATUS,
      note: ADMIN_MESSAGES.AUTO_CONTACTED_NOTE,
      adminId,
    });

  return {
    async send(config: SubmissionTypeConfig, id: number, input: ReplyInput, adminId: number) {
      const target = await submissions.findReplyTarget(config, id);
      if (!target) return null;
      const outcome = await deliver(config, id, target, input);
      return db.transaction(async (tx) => {
        const reply = await createReplyRepository(tx).insertReply({
          submissionType: config.type,
          submissionId: id,
          ...input,
          sentTo: target.email,
          sentBy: adminId,
          ...outcome,
        });
        if (outcome.emailStatus === 'SENT') await markContacted(tx, config, id, adminId);
        return reply;
      });
    },

    async retry(config: SubmissionTypeConfig, id: number, replyId: number, adminId: number) {
      const [reply, target] = await Promise.all([
        replies.findReply(config.type, id, replyId),
        submissions.findReplyTarget(config, id),
      ]);
      if (!reply || !target) return { error: 'not_found' as const };
      if (reply.emailStatus === 'SENT') return { error: 'already_sent' as const };
      const outcome = await deliver(config, id, target, reply);
      return db.transaction(async (tx) => {
        const repository = createReplyRepository(tx);
        await repository.updateReplyEmail(replyId, outcome);
        if (outcome.emailStatus === 'SENT') await markContacted(tx, config, id, adminId);
        return { reply: await repository.findReply(config.type, id, replyId) };
      });
    },
  };
};

export type ReplyService = ReturnType<typeof createReplyService>;
