import { eq } from 'drizzle-orm';
import type { Executor } from '../../database/client.js';
import { jobApplications } from '../../database/schema.js';
import { firstRow, receiptColumns } from '../../common/helpers/submission.helper.js';

export const createJobApplicationRepository = (db: Executor) => ({
  insert: async (row: typeof jobApplications.$inferInsert) =>
    firstRow(
      await db.insert(jobApplications).values(row).returning(receiptColumns(jobApplications))
    ),

  async findResume(id: number) {
    const [row] = await db
      .select({
        fileName: jobApplications.resumeFileName,
        mimeType: jobApplications.resumeMimeType,
        data: jobApplications.resumeData,
      })
      .from(jobApplications)
      .where(eq(jobApplications.id, id));
    return row;
  },
});
