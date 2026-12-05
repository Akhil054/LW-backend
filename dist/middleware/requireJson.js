import { API_MESSAGES, HTTP_STATUS } from '../constants/apiConstants.js';
import { sendError } from '../utils/response.js';
/** POST endpoints accept JSON only (contract §1): anything else gets 415. */
export const requireJson = (req, res, next) => {
    if (!req.is('application/json')) {
        sendError(res, HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE, API_MESSAGES.UNSUPPORTED_MEDIA_TYPE);
        return;
    }
    next();
};
//# sourceMappingURL=requireJson.js.map