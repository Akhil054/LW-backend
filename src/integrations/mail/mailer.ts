import type { Logger } from '../../common/helpers/logger.helper.js';

export interface MailMessage {
  to: string;
  from: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends one email; throws when the provider refuses it. A real provider plugs in here later. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/**
 * Development mailer: sends nothing and logs only safe facts (no address, no content), so
 * replies can be built and tested before an email provider is chosen.
 */
export const createLogMailer = (logger: Logger): Mailer => ({
  async send(message) {
    logger.info(
      { mailer: 'log', subjectLength: message.subject.length, textLength: message.text.length },
      'email not sent (development mailer)'
    );
  },
});
