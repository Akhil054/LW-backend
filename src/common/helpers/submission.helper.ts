import type { contactEnquiries, demoRequests, jobApplications } from '../../database/schema.js';

/** Request facts stored alongside a submission (never raw IPs). */
export interface SubmissionMeta {
  ipHash: string | null;
  userAgent: string | null;
  receivedAt: Date;
}

/** What the API returns to the website after saving. */
export interface SubmissionReceipt {
  id: string;
  referenceNo: string;
  createdAt: string;
}

export interface SubmissionOutcome {
  receipt: SubmissionReceipt;
  /** True when an earlier matching submission was found and nothing new was saved. */
  duplicate: boolean;
}

type SubmissionTable = typeof demoRequests | typeof contactEnquiries | typeof jobApplications;

export const receiptColumns = (table: SubmissionTable) => ({
  id: table.id,
  referenceNo: table.referenceNo,
  createdAt: table.createdAt,
});

export const firstRow = <T>(rows: T[]): T => {
  const [row] = rows;
  if (!row) throw new Error('Insert returned no row');
  return row;
};

export const toReceipt = (row: {
  id: number;
  referenceNo: string;
  createdAt: Date;
}): SubmissionReceipt => ({
  id: String(row.id),
  referenceNo: row.referenceNo,
  createdAt: row.createdAt.toISOString(),
});

export const metaColumns = (meta: SubmissionMeta, sourcePage: string) => ({
  consentAt: meta.receivedAt,
  sourcePage,
  ipHash: meta.ipHash,
  userAgent: meta.userAgent,
});
