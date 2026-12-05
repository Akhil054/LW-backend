import { SUBMISSION_TYPE_CONFIGS } from '../config/submissionTypes.js';
import { ADMIN_LIMITS } from '../constants/adminConstants.js';
import { createAdminUserRepository } from '../repositories/adminUserRepository.js';
import { createSubmissionActivityRepository } from '../repositories/submissionActivityRepository.js';
import { createSubmissionRepository } from '../repositories/submissionRepository.js';
const LATEST_QUERY = {
    page: 1,
    pageSize: ADMIN_LIMITS.LATEST_COUNT,
    sortField: 'createdAt',
    descending: true,
};
/**
 * Locks the row, updates its status and records the change, inside the caller's transaction,
 * so the status, `updated_by` and the history entry are always saved together.
 */
export const applyStatusChange = async (tx, config, id, change) => {
    const submissions = createSubmissionRepository(tx);
    const fromStatus = await submissions.lockStatus(config, id);
    if (fromStatus === undefined)
        return 'not_found';
    if (fromStatus === change.toStatus || (change.onlyFrom && fromStatus !== change.onlyFrom)) {
        return 'unchanged';
    }
    await submissions.setStatus(config, id, change.toStatus, change.adminId);
    await createSubmissionActivityRepository(tx).insertStatusChange({
        submissionType: config.type,
        submissionId: id,
        fromStatus,
        toStatus: change.toStatus,
        note: change.note,
        changedBy: change.adminId,
    });
    return 'changed';
};
export const createAdminSubmissionService = (db, jobOpenings) => {
    const submissions = createSubmissionRepository(db);
    const activity = createSubmissionActivityRepository(db);
    const admins = createAdminUserRepository(db);
    return {
        async list(config, query) {
            const { items, total } = await submissions.list(config, query);
            return { items, total, page: query.page, pageSize: query.pageSize };
        },
        exportRows: (config, query) => submissions.exportRows(config, query),
        async detail(config, id) {
            const submission = await submissions.findDetail(config, id);
            if (!submission)
                return null;
            const [replies, statusHistory] = await Promise.all([
                activity.listReplies(config.type, id),
                activity.listStatusHistory(config.type, id),
            ]);
            return { submission, replies, statusHistory };
        },
        changeStatus: (config, id, input, adminId) => db.transaction((tx) => applyStatusChange(tx, config, id, {
            toStatus: input.status,
            note: input.note ?? null,
            adminId,
        })),
        findResume: (id) => submissions.findResume(id),
        markSeen: (config, adminId) => admins.markListSeen(adminId, config.type),
        /**
         * Per form: statuses and filter options, counts per status (zeros included), total, latest
         * 5, and `unread`: received since this admin last opened the list.
         */
        async dashboard(adminId) {
            const seen = await admins.listSeenTimes(adminId);
            return Promise.all(SUBMISSION_TYPE_CONFIGS.map(async (config) => {
                const seenAt = seen.find((row) => row.submissionType === config.type)?.seenAt;
                const [counts, latest, unread] = await Promise.all([
                    submissions.statusCounts(config),
                    submissions.list(config, LATEST_QUERY),
                    submissions.countReceivedAfter(config, seenAt),
                ]);
                const countOf = (status) => counts.find((row) => row.status === status)?.count;
                return {
                    path: config.path,
                    label: config.label,
                    statuses: config.statuses,
                    category: {
                        param: config.category.param,
                        label: config.category.label,
                        values: config.category.values ?? (await jobOpenings.roleSlugs()),
                    },
                    total: latest.total,
                    unread,
                    counts: Object.fromEntries(config.statuses.map((status) => [status, countOf(status) ?? 0])),
                    latest: latest.items,
                };
            }));
        },
    };
};
//# sourceMappingURL=adminSubmissionService.js.map