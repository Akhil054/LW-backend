import { and, desc, eq, gt, sql } from 'drizzle-orm';
import type { Executor } from '../../database/client.js';
import { demoRequests, type NewDemoRequestRow } from '../../database/schema.js';
import { firstRow, receiptColumns } from '../../common/helpers/submission.helper.js';

export const createDemoRequestRepository = (db: Executor) => ({
  /** Serialises concurrent identical demo requests (double clicks) until the transaction ends. */
  async lockKey(key: string): Promise<void> {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
  },

  async findRecent(email: string, productSlug: string, windowHours: number) {
    const [row] = await db
      .select(receiptColumns(demoRequests))
      .from(demoRequests)
      .where(
        and(
          eq(sql`lower(${demoRequests.workEmail})`, email),
          eq(demoRequests.productSlug, productSlug),
          gt(demoRequests.createdAt, sql`now() - make_interval(hours => ${windowHours})`)
        )
      )
      .orderBy(desc(demoRequests.createdAt))
      .limit(1);
    return row;
  },

  insert: async (row: NewDemoRequestRow) =>
    firstRow(await db.insert(demoRequests).values(row).returning(receiptColumns(demoRequests))),
});
