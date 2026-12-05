import { sql } from 'drizzle-orm';
import { bigint, customType, text, timestamp } from 'drizzle-orm/pg-core';
import { adminUsers } from './admin.schema.js';

/** Column types and column groups shared by several tables. */

export const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
});

export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const referenceDefault = (prefix: string, sequence: string) =>
  sql.raw(`website.format_reference('${prefix}', nextval('website.${sequence}'))`);

export const submissionMeta = {
  consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
  sourcePage: text('source_page').notNull(),
  ipHash: text('ip_hash'),
  userAgent: text('user_agent'),
  updatedBy: bigint('updated_by', { mode: 'number' }).references(() => adminUsers.id),
};
