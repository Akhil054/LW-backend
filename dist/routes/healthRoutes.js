import { sql } from 'drizzle-orm';
import { Router } from 'express';
import { API_MESSAGES, API_ROUTES, HTTP_STATUS } from '../constants/apiConstants.js';
import { describeError } from '../utils/logger.js';
import { sendSuccess } from '../utils/response.js';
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
//# sourceMappingURL=healthRoutes.js.map