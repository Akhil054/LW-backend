import { eq, sql } from 'drizzle-orm';
import type { SubmissionType } from '../../constants/admin.constants.js';
import type { Executor } from '../../database/client.js';
import { adminListViews } from '../../database/schema.js';

/** When each admin last opened each list (the sidebar's unread counts). */
export const createListViewRepository = (db: Executor) => ({
  async markListSeen(adminId: number, submissionType: SubmissionType): Promise<void> {
    await db
      .insert(adminListViews)
      .values({ adminId, submissionType, seenAt: sql`now()` })
      .onConflictDoUpdate({
        target: [adminListViews.adminId, adminListViews.submissionType],
        set: { seenAt: sql`now()` },
      });
  },

  listSeenTimes: (adminId: number) =>
    db
      .select({ submissionType: adminListViews.submissionType, seenAt: adminListViews.seenAt })
      .from(adminListViews)
      .where(eq(adminListViews.adminId, adminId)),
});
