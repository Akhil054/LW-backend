import { sql } from 'drizzle-orm';
import { Router } from 'express';
import { API_ROUTES } from '../../constants/api.constants.js';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { describeError } from '../../common/helpers/logger.helper.js';
import { sendSuccess } from '../../common/helpers/api-response.helper.js';
export const createHealthRouter = (db, logger) => {
    const router = Router();
    router.get(API_ROUTES.HEALTH, async (_req, res) => {
        try {
            await db.execute(sql `select 1`);
            sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { status: 'ok', database: 'ok' });
        }
        catch (error) {
            logger.error(describeError(error), 'health check: database unreachable');
            res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
                success: false,
                message: API_MESSAGES.DATABASE_UNAVAILABLE,
                data: { status: 'error', database: 'error' },
            });
        }
    });
    return router;
};
//# sourceMappingURL=health.routes.js.map