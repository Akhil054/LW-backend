import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { sendError } from '../helpers/api-response.helper.js';
/** POST endpoints accept JSON only (contract §1): anything else gets 415. */
export const requireJson = (req, res, next) => {
    if (!req.is('application/json')) {
        sendError(res, HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE, API_MESSAGES.UNSUPPORTED_MEDIA_TYPE);
        return;
    }
    next();
};
//# sourceMappingURL=require-json.middleware.js.map