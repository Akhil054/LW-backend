import { ADMIN_LIMITS } from '../../constants/admin.constants.js';
import type { Database } from '../../database/client.js';
import {
  SUBMISSION_TYPE_CONFIGS,
  type SubmissionTypeConfig,
} from '../admin-submissions/admin-submissions.config.js';
import { createSubmissionRepository } from '../admin-submissions/admin-submissions.repository.js';
import type { ListQuery } from '../admin-submissions/admin-submissions.validator.js';
import type { JobOpeningService } from '../job-openings/job-openings.service.js';
import { createListViewRepository } from './admin-dashboard.repository.js';

const LATEST_QUERY: ListQuery = {
  page: 1,
  pageSize: ADMIN_LIMITS.LATEST_COUNT,
  sortField: 'createdAt',
  descending: true,
};

export const createAdminDashboardService = (db: Database, jobOpenings: JobOpeningService) => {
  const submissions = createSubmissionRepository(db);
  const listViews = createListViewRepository(db);

  return {
    markSeen: (config: SubmissionTypeConfig, adminId: number) =>
      listViews.markListSeen(adminId, config.type),

    /**
     * Per form: statuses and filter options, counts per status (zeros included), total, latest
     * 5, and `unread`: received since this admin last opened the list.
     */
    async summary(adminId: number) {
      const seen = await listViews.listSeenTimes(adminId);
      return Promise.all(
        SUBMISSION_TYPE_CONFIGS.map(async (config) => {
          const seenAt = seen.find((row) => row.submissionType === config.type)?.seenAt;
          const [counts, latest, unread] = await Promise.all([
            submissions.statusCounts(config),
            submissions.list(config, LATEST_QUERY),
            submissions.countReceivedAfter(config, seenAt),
          ]);
          const countOf = (status: string) => counts.find((row) => row.status === status)?.count;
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
            counts: Object.fromEntries(
              config.statuses.map((status) => [status, countOf(status) ?? 0])
            ),
            latest: latest.items,
          };
        })
      );
    },
  };
};

export type AdminDashboardService = ReturnType<typeof createAdminDashboardService>;
