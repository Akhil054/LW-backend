import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  ilike,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { HIDDEN_DETAIL_COLUMNS, type SubmissionTypeConfig } from './admin-submissions.config.js';
import { ADMIN_LIMITS } from '../../constants/admin.constants.js';
import type { Executor } from '../../database/client.js';
import type { ListQuery } from './admin-submissions.validator.js';

/** Who a reply goes to. */
export interface ReplyTarget {
  email: string;
  fullName: string;
  referenceNo: string;
}

/** Escapes LIKE wildcards so a search for "50%" matches the text "50%". */
const containsPattern = (term: string) => `%${term.replace(/[\\%_]/g, '\\$&')}%`;

/**
 * Matches name, email, reference, company, phone, and the form's own field by its words
 * ("qa engineer" finds the slug "qa-engineer", "product enquiry" finds "PRODUCT_ENQUIRY").
 */
const searchFor = ({ columns, category }: SubmissionTypeConfig, term: string): SQL | undefined => {
  const text = [
    columns.fullName,
    columns.email,
    columns.referenceNo,
    columns.company,
    columns.phoneNumber,
  ];
  const words = containsPattern(term.replace(/[-_]+/g, ' '));
  return or(
    ...text.flatMap((column) => (column ? [ilike(column, containsPattern(term))] : [])),
    sql`replace(replace(${category.column}::text, '-', ' '), '_', ' ') ilike ${words}`
  );
};

const whereFor = (config: SubmissionTypeConfig, query: ListQuery): SQL | undefined => {
  const { columns } = config;
  return and(
    query.status ? eq(columns.status, query.status) : undefined,
    query.category ? eq(config.category.column, query.category) : undefined,
    query.from ? sql`${columns.createdAt} >= ${query.from}::date` : undefined,
    query.to ? sql`${columns.createdAt} < ${query.to}::date + 1` : undefined,
    query.search ? searchFor(config, query.search) : undefined
  );
};

const orderFor = ({ columns }: SubmissionTypeConfig, query: ListQuery) => {
  const direction = query.descending ? desc : asc;
  return [direction(columns[query.sortField]), direction(columns.id)];
};

/** The row shape every list, dashboard and CSV export uses. */
const summaryColumns = ({ columns, category }: SubmissionTypeConfig) => ({
  id: columns.id,
  referenceNo: columns.referenceNo,
  fullName: columns.fullName,
  email: columns.email,
  company: columns.company ?? sql<null>`null`,
  category: category.column,
  status: columns.status,
  createdAt: columns.createdAt,
});

export const createSubmissionRepository = (db: Executor) => ({
  async list(config: SubmissionTypeConfig, query: ListQuery) {
    const where = whereFor(config, query);
    const [items, [totals]] = await Promise.all([
      db
        .select(summaryColumns(config))
        .from(config.table)
        .where(where)
        .orderBy(...orderFor(config, query))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(config.table).where(where),
    ]);
    return { items, total: totals?.total ?? 0 };
  },

  exportRows(config: SubmissionTypeConfig, query: ListQuery) {
    const { columns } = config;
    return db
      .select({
        ...summaryColumns(config),
        countryCode: columns.countryCode,
        phoneNumber: columns.phoneNumber,
      })
      .from(config.table)
      .where(whereFor(config, query))
      .orderBy(...orderFor(config, query))
      .limit(ADMIN_LIMITS.EXPORT_MAX_ROWS);
  },

  async findDetail(config: SubmissionTypeConfig, id: number) {
    const visible = Object.fromEntries(
      Object.entries(getTableColumns(config.table)).filter(
        ([key]) => !HIDDEN_DETAIL_COLUMNS.includes(key)
      )
    );
    const [row] = await db.select(visible).from(config.table).where(eq(config.columns.id, id));
    return row;
  },

  /** The current status, locked until the surrounding transaction ends. */
  async lockStatus(config: SubmissionTypeConfig, id: number): Promise<string | undefined> {
    const [row] = await db
      .select({ status: config.columns.status })
      .from(config.table)
      .where(eq(config.columns.id, id))
      .for('update');
    return row?.status as string | undefined;
  },

  async setStatus(config: SubmissionTypeConfig, id: number, status: string, adminId: number) {
    const { columns } = config;
    await db.execute(
      sql`update ${config.table} set ${sql.identifier(columns.status.name)} = ${status},
        ${sql.identifier(columns.updatedBy.name)} = ${adminId},
        ${sql.identifier(columns.updatedAt.name)} = now()
        where ${columns.id} = ${id}`
    );
  },

  async findReplyTarget(config: SubmissionTypeConfig, id: number) {
    const { columns } = config;
    const [row] = await db
      .select({
        email: columns.email,
        fullName: columns.fullName,
        referenceNo: columns.referenceNo,
      })
      .from(config.table)
      .where(eq(columns.id, id));
    return row as ReplyTarget | undefined;
  },

  /** Submissions received after `since` (all of them when the list was never opened). */
  async countReceivedAfter(config: SubmissionTypeConfig, since: Date | undefined) {
    const [row] = await db
      .select({ total: count() })
      .from(config.table)
      .where(since ? gt(config.columns.createdAt, since) : undefined);
    return row?.total ?? 0;
  },

  statusCounts(config: SubmissionTypeConfig) {
    const { status } = config.columns;
    return db.select({ status, count: count() }).from(config.table).groupBy(status);
  },
});

export type SubmissionRepository = ReturnType<typeof createSubmissionRepository>;
