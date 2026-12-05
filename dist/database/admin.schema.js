import { sql } from 'drizzle-orm';
import { bigint, boolean, check, index, primaryKey, text, timestamp, } from 'drizzle-orm/pg-core';
import { ADMIN_LIMITS, ADMIN_ROLES, EMAIL_STATUSES, SUBMISSION_TYPES, } from '../constants/admin.constants.js';
import { lengthBetweenCheck, maxLengthCheck } from './checks.js';
import { website } from './website.schema.js';
export const adminRole = website.enum('admin_role', ADMIN_ROLES);
export const submissionType = website.enum('submission_type', SUBMISSION_TYPES);
export const emailStatus = website.enum('email_status', EMAIL_STATUSES);
const id = () => bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity();
const adminRef = (name) => bigint(name, { mode: 'number' }).references(() => adminUsers.id);
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
/** Admin panel users. Created only with `npm run admin:create` (no seed data). */
export const adminUsers = website.table('admin_users', {
    id: id(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    /** scrypt hash with a per-user salt (src/common/helpers/password.helper.ts). */
    passwordHash: text('password_hash').notNull(),
    role: adminRole('role').notNull().default('VIEWER'),
    isActive: boolean('is_active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date()),
    updatedBy: adminRef('updated_by'),
}, () => [check('admin_users_email_lowercase_check', sql.raw('"email" = lower("email")'))]);
/** Emails sent to a submitter from the admin panel; kept even when sending failed. */
export const submissionReplies = website.table('submission_replies', {
    id: id(),
    submissionType: submissionType('submission_type').notNull(),
    submissionId: bigint('submission_id', { mode: 'number' }).notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    sentTo: text('sent_to').notNull(),
    sentBy: adminRef('sent_by').notNull(),
    emailStatus: emailStatus('email_status').notNull(),
    emailError: text('email_error'),
    createdAt: createdAt(),
}, (table) => [
    lengthBetweenCheck('submission_replies_subject_length_check', table.subject, ADMIN_LIMITS.REPLY_SUBJECT_MIN, ADMIN_LIMITS.REPLY_SUBJECT_MAX),
    lengthBetweenCheck('submission_replies_body_length_check', table.body, ADMIN_LIMITS.REPLY_BODY_MIN, ADMIN_LIMITS.REPLY_BODY_MAX),
    index('submission_replies_submission_idx').on(table.submissionType, table.submissionId, table.createdAt.desc()),
]);
/** Every status change, by an admin or automatically after a reply. */
export const submissionStatusHistory = website.table('submission_status_history', {
    id: id(),
    submissionType: submissionType('submission_type').notNull(),
    submissionId: bigint('submission_id', { mode: 'number' }).notNull(),
    fromStatus: text('from_status').notNull(),
    toStatus: text('to_status').notNull(),
    note: text('note'),
    changedBy: adminRef('changed_by').notNull(),
    createdAt: createdAt(),
}, (table) => [
    maxLengthCheck('submission_status_history_note_length_check', table.note, ADMIN_LIMITS.NOTE_MAX),
    index('submission_status_history_submission_idx').on(table.submissionType, table.submissionId, table.createdAt.desc()),
]);
/** When each admin last opened each list: submissions received after it count as unread. */
export const adminListViews = website.table('admin_list_views', {
    adminId: bigint('admin_id', { mode: 'number' })
        .notNull()
        .references(() => adminUsers.id, { onDelete: 'cascade' }),
    submissionType: submissionType('submission_type').notNull(),
    seenAt: timestamp('seen_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.adminId, table.submissionType] })]);
//# sourceMappingURL=admin.schema.js.map