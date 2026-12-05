import { and, desc, eq } from 'drizzle-orm';
import type { EmailStatus, SubmissionType } from '../../constants/admin.constants.js';
import type { Executor } from '../../database/client.js';
import { adminUsers, submissionReplies } from '../../database/schema.js';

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

export interface NewReply {
  submissionType: SubmissionType;
  submissionId: number;
  subject: string;
  body: string;
  sentTo: string;
  sentBy: number;
  emailStatus: EmailStatus;
  emailError: string | null;
}

export const createReplyRepository = (db: Executor) => {
  const replyOf = (type: SubmissionType, submissionId: number) =>
    and(
      eq(submissionReplies.submissionType, type),
      eq(submissionReplies.submissionId, submissionId)
    );

  const findReply = async (type: SubmissionType, submissionId: number, replyId: number) => {
    const [row] = await db
      .select(REPLY)
      .from(submissionReplies)
      .innerJoin(adminUsers, eq(adminUsers.id, submissionReplies.sentBy))
      .where(and(replyOf(type, submissionId), eq(submissionReplies.id, replyId)));
    return row;
  };

  return {
    findReply,

    listReplies: (type: SubmissionType, submissionId: number) =>
      db
        .select(REPLY)
        .from(submissionReplies)
        .innerJoin(adminUsers, eq(adminUsers.id, submissionReplies.sentBy))
        .where(replyOf(type, submissionId))
        .orderBy(desc(submissionReplies.createdAt), desc(submissionReplies.id)),

    async insertReply(reply: NewReply) {
      const [row] = await db
        .insert(submissionReplies)
        .values(reply)
        .returning({ id: submissionReplies.id });
      return findReply(reply.submissionType, reply.submissionId, row?.id ?? 0);
    },

    async updateReplyEmail(
      replyId: number,
      outcome: { emailStatus: EmailStatus; emailError: string | null }
    ) {
      await db.update(submissionReplies).set(outcome).where(eq(submissionReplies.id, replyId));
    },
  };
};
