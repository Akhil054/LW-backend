import { and, desc, eq, gt, sql } from 'drizzle-orm';
import { contactEnquiries, demoRequests, jobApplications, } from '../../database/schema.js';
/** Columns the website gets back after saving (its receipt). */
const receiptOf = (table) => ({
    id: table.id,
    referenceNo: table.referenceNo,
    createdAt: table.createdAt,
});
const firstRow = (rows) => {
    const [row] = rows;
    if (!row)
        throw new Error('Insert returned no row');
    return row;
};
/** Inserts from the three public forms, plus the demo duplicate lookup. */
export const createPublicSubmissionRepository = (db) => ({
    /** Serialises concurrent identical demo requests (double clicks) until the transaction ends. */
    async lockDemoKey(key) {
        await db.execute(sql `select pg_advisory_xact_lock(hashtext(${key}))`);
    },
    async findRecentDemo(email, productSlug, windowHours) {
        const [row] = await db
            .select(receiptOf(demoRequests))
            .from(demoRequests)
            .where(and(eq(sql `lower(${demoRequests.workEmail})`, email), eq(demoRequests.productSlug, productSlug), gt(demoRequests.createdAt, sql `now() - make_interval(hours => ${windowHours})`)))
            .orderBy(desc(demoRequests.createdAt))
            .limit(1);
        return row;
    },
    insertDemo: async (row) => firstRow(await db.insert(demoRequests).values(row).returning(receiptOf(demoRequests))),
    insertContact: async (row) => firstRow(await db.insert(contactEnquiries).values(row).returning(receiptOf(contactEnquiries))),
    insertJob: async (row) => firstRow(await db.insert(jobApplications).values(row).returning(receiptOf(jobApplications))),
});
//# sourceMappingURL=submissions.repository.js.map