import { Router } from 'express';
import { API_MESSAGES, API_ROUTES, HTTP_STATUS, PUBLIC_JOBS_MAX_AGE_SECONDS, } from '../constants/apiConstants.js';
import { sendSuccess } from '../utils/response.js';
/** GET /jobs: the openings the website's /careers page lists (published, deadline not passed). */
export const createJobRouter = (jobOpenings) => {
    const router = Router();
    router.get(API_ROUTES.JOBS, async (_req, res) => {
        const items = await jobOpenings.listOpen();
        res.setHeader('Cache-Control', `public, max-age=${PUBLIC_JOBS_MAX_AGE_SECONDS}`);
        sendSuccess(res, HTTP_STATUS.OK, API_MESSAGES.OK, { items });
    });
    return router;
};
//# sourceMappingURL=jobRoutes.js.map