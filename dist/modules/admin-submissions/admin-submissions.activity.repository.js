import { and, desc, eq } from 'drizzle-orm';
import { adminUsers, submissionReplies, submissionStatusHistory } from '../../database/schema.js';
const REPLY = {
    id: submissionReplies.id,
    subject: submissionReplies.subject,
    body: submissionReplies.body,
    sentTo: submissionReplies.sentTo,
    sentByName: adminUsers.name,
    emailStatus: submissionReplies.emailStatus,
    emailError: submissionReplies.emailError,
    createdAt: submissionReplies.createdAt,
};
/** Replies and status history: both belong to one submission (type + id). */
export const createSubmissionActivityRepository = (db) => {
    const replyOf = (type, submissionId) => and(eq(submissionReplies.submissionType, type), eq(submissionReplies.submissionId, submissionId));
    const findReply = async (type, submissionId, replyId) => {
        const [row] = await db
            .select(REPLY)
            .from(submissionReplies)
            .innerJoin(adminUsers, eq(adminUsers.id, submissionReplies.sentBy))
            .where(and(replyOf(type, submissionId), eq(submissionReplies.id, replyId)));
        return row;
    };
    return {
        findReply,
        listReplies: (type, submissionId) => db
            .select(REPLY)
            .from(submissionReplies)
            .innerJoin(adminUsers, eq(adminUsers.id, submissionReplies.sentBy))
            .where(replyOf(type, submissionId))
            .orderBy(desc(submissionReplies.createdAt), desc(submissionReplies.id)),
        async insertReply(reply) {
            const [row] = await db
                .insert(submissionReplies)
                .values(reply)
                .returning({ id: submissionReplies.id });
            return findReply(reply.submissionType, reply.submissionId, row?.id ?? 0);
        },
        async updateReplyEmail(replyId, outcome) {
            await db.update(submissionReplies).set(outcome).where(eq(submissionReplies.id, replyId));
        },
        async insertStatusChange(change) {
            await db.insert(submissionStatusHistory).values(change);
        },
        listStatusHistory: (type, submissionId) => db
            .select({
            id: submissionStatusHistory.id,
            fromStatus: submissionStatusHistory.fromStatus,
            toStatus: submissionStatusHistory.toStatus,
            note: submissionStatusHistory.note,
            changedByName: adminUsers.name,
            createdAt: submissionStatusHistory.createdAt,
        })
            .from(submissionStatusHistory)
            .innerJoin(adminUsers, eq(adminUsers.id, submissionStatusHistory.changedBy))
            .where(and(eq(submissionStatusHistory.submissionType, type), eq(submissionStatusHistory.submissionId, submissionId)))
            .orderBy(desc(submissionStatusHistory.createdAt), desc(submissionStatusHistory.id)),
    };
};
//# sourceMappingURL=admin-submissions.activity.repository.js.map