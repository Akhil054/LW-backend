import { ADMIN_LIMITS } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES } from '../../constants/messages.constants.js';
import { CONTACTED_STATUS, INITIAL_STATUS } from '../../constants/reference.constants.js';
import { createSubmissionActivityRepository } from './admin-submissions.activity.repository.js';
import { createSubmissionRepository } from './admin-submissions.repository.js';
import { buildAdminReplyEmail } from './admin-submissions.reply-template.js';
import { describeError } from '../../common/helpers/logger.helper.js';
import { applyStatusChange } from './admin-submissions.service.js';
export const createReplyService = ({ db, mailer, logger, mailFrom, mailReplyTo, }) => {
    const submissions = createSubmissionRepository(db);
    const activity = createSubmissionActivityRepository(db);
    /** Sends one email. A failure is returned (and later stored), never thrown. */
    const deliver = async (config, id, target, reply) => {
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
        }
        catch (error) {
            logger.warn({ type: config.type, id, ...describeError(error) }, 'reply email failed');
            const detail = error instanceof Error ? error.message : String(error);
            return { emailStatus: 'FAILED', emailError: detail.slice(0, ADMIN_LIMITS.EMAIL_ERROR_MAX) };
        }
    };
    /** A sent reply moves a submission from "new" to "contacted" (never from a later status). */
    const markContacted = (tx, config, id, adminId) => applyStatusChange(tx, config, id, {
        toStatus: CONTACTED_STATUS,
        onlyFrom: INITIAL_STATUS,
        note: ADMIN_MESSAGES.AUTO_CONTACTED_NOTE,
        adminId,
    });
    return {
        /** Emails the submitter and stores the reply, even when sending failed. Null = not found. */
        async send(config, id, input, adminId) {
            const target = await submissions.findReplyTarget(config, id);
            if (!target)
                return null;
            const outcome = await deliver(config, id, target, input);
            return db.transaction(async (tx) => {
                const reply = await createSubmissionActivityRepository(tx).insertReply({
                    submissionType: config.type,
                    submissionId: id,
                    ...input,
                    sentTo: target.email,
                    sentBy: adminId,
                    ...outcome,
                });
                if (outcome.emailStatus === 'SENT')
                    await markContacted(tx, config, id, adminId);
                return reply;
            });
        },
        /** Re-sends a FAILED reply with its stored subject and body. */
        async retry(config, id, replyId, adminId) {
            const [reply, target] = await Promise.all([
                activity.findReply(config.type, id, replyId),
                submissions.findReplyTarget(config, id),
            ]);
            if (!reply || !target)
                return { error: 'not_found' };
            if (reply.emailStatus === 'SENT')
                return { error: 'already_sent' };
            const outcome = await deliver(config, id, target, reply);
            return db.transaction(async (tx) => {
                const repository = createSubmissionActivityRepository(tx);
                await repository.updateReplyEmail(replyId, outcome);
                if (outcome.emailStatus === 'SENT')
                    await markContacted(tx, config, id, adminId);
                return { reply: await repository.findReply(config.type, id, replyId) };
            });
        },
    };
};
//# sourceMappingURL=admin-submissions.reply.service.js.map