import { and, desc, eq } from 'drizzle-orm';
import type { SubmissionType } from '../../constants/admin.constants.js';
import type { Executor } from '../../database/client.js';
import { adminUsers, submissionStatusHistory } from '../../database/schema.js';

export interface NewStatusChange {
  submissionType: SubmissionType;
  submissionId: number;
  fromStatus: string;
  toStatus: string;
  note: string | null;
  changedBy: number;
}

export const createStatusHistoryRepository = (db: Executor) => ({
  async insertStatusChange(change: NewStatusChange) {
    await db.insert(submissionStatusHistory).values(change);
  },

  listStatusHistory: (type: SubmissionType, submissionId: number) =>
    db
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
      .where(
        and(
          eq(submissionStatusHistory.submissionType, type),
          eq(submissionStatusHistory.submissionId, submissionId)
        )
      )
      .orderBy(desc(submissionStatusHistory.createdAt), desc(submissionStatusHistory.id)),
});
