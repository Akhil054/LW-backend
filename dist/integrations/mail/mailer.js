/**
 * Development mailer: sends nothing and logs only safe facts (no address, no content), so
 * replies can be built and tested before an email provider is chosen.
 */
export const createLogMailer = (logger) => ({
    async send(message) {
        logger.info({ mailer: 'log', subjectLength: message.subject.length, textLength: message.text.length }, 'email not sent (development mailer)');
    },
});
//# sourceMappingURL=mailer.js.map