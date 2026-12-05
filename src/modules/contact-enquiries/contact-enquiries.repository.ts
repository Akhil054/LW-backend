import type { Executor } from '../../database/client.js';
import { contactEnquiries, type NewContactEnquiryRow } from '../../database/schema.js';
import { firstRow, receiptColumns } from '../../common/helpers/submission.helper.js';

export const createContactEnquiryRepository = (db: Executor) => ({
  insert: async (row: NewContactEnquiryRow) =>
    firstRow(
      await db.insert(contactEnquiries).values(row).returning(receiptColumns(contactEnquiries))
    ),
});
