/** Today's calendar date (YYYY-MM-DD) in a time zone, e.g. 'Asia/Kolkata'. */
export const todayIn = (timeZone, now = new Date()) => new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
}).format(now);
//# sourceMappingURL=date.helper.js.map