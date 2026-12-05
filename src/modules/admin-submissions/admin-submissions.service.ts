import type { SubmissionTypeConfig } from './admin-submissions.config.js';
import type { Database, Executor } from '../../database/client.js';
import { createReplyRepository } from '../admin-replies/admin-replies.repository.js';
import { createSubmissionRepository } from './admin-submissions.repository.js';
import { createStatusHistoryRepository } from './admin-submissions.status-history.repository.js';
import type { ListQuery, StatusChangeInput } from './admin-submissions.validator.js';

export type StatusChangeOutcome = 'changed' | 'unchanged' | 'not_found';

interface StatusChange {
  toStatus: string;
  note: string | null;
  adminId: number;
  /** Only change when the current status is this one (used for the automatic "contacted"). */
  onlyFrom?: string;
}

/**
 * Locks the row, updates its status and records the change, inside the caller's transaction,
 * so the status, `updated_by` and the history entry are always saved together.
 */
export const applyStatusChange = async (
  tx: Executor,
  config: SubmissionTypeConfig,
  id: number,
  change: StatusChange
): Promise<StatusChangeOutcome> => {
  const submissions = createSubmissionRepository(tx);
  const fromStatus = await submissions.lockStatus(config, id);
  if (fromStatus === undefined) return 'not_found';
  if (fromStatus === change.toStatus || (change.onlyFrom && fromStatus !== change.onlyFrom)) {
    return 'unchanged';
  }
  await submissions.setStatus(config, id, change.toStatus, change.adminId);
  await createStatusHistoryRepository(tx).insertStatusChange({
    submissionType: config.type,
    submissionId: id,
    fromStatus,
    toStatus: change.toStatus,
    note: change.note,
    changedBy: change.adminId,
  });
  return 'changed';
};

export const createAdminSubmissionService = (db: Database) => {
  const submissions = createSubmissionRepository(db);
  const replyRepository = createReplyRepository(db);
  const statusHistoryRepository = createStatusHistoryRepository(db);

  return {
    async list(config: SubmissionTypeConfig, query: ListQuery) {
      const { items, total } = await submissions.list(config, query);
      return { items, total, page: query.page, pageSize: query.pageSize };
    },

    exportRows: (config: SubmissionTypeConfig, query: ListQuery) =>
      submissions.exportRows(config, query),

    async detail(config: SubmissionTypeConfig, id: number) {
      const submission = await submissions.findDetail(config, id);
      if (!submission) return null;
      const [replies, statusHistory] = await Promise.all([
        replyRepository.listReplies(config.type, id),
        statusHistoryRepository.listStatusHistory(config.type, id),
      ]);
      return { submission, replies, statusHistory };
    },

    changeStatus: (
      config: SubmissionTypeConfig,
      id: number,
      input: StatusChangeInput,
      adminId: number
    ) =>
      db.transaction((tx) =>
        applyStatusChange(tx, config, id, {
          toStatus: input.status,
          note: input.note ?? null,
          adminId,
        })
      ),
  };
};

export type AdminSubmissionService = ReturnType<typeof createAdminSubmissionService>;
