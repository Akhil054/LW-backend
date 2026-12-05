export const sendSuccess = (res, status, message, data) => res.status(status).json({ success: true, message, data });
export const sendError = (res, status, message, errors) => res
    .status(status)
    .json(errors && errors.length > 0
    ? { success: false, message, errors }
    : { success: false, message });
//# sourceMappingURL=api-response.helper.js.map