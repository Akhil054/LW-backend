import { REPLY_SIGNATURE } from '../../constants/admin.constants.js';
import type { MailMessage } from '../../integrations/mail/mailer.js';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);

export const toHeaderValue = (value: string): string => value.replace(/[\r\n]+/g, ' ').trim();

interface AdminReplyInput {
  to: string;
  from: string;
  replyTo: string;
  subject: string;
  body: string;
  recipientName: string;
  referenceNo: string;
}

export const buildAdminReplyEmail = (input: AdminReplyInput): MailMessage => {
  const greeting = `Dear ${input.recipientName},`;
  const reference = `Reference: ${input.referenceNo}`;
  const text = [greeting, '', input.body, '', ...REPLY_SIGNATURE, '', reference].join('\n');
  const paragraphs = input.body
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
  const html = [
    `<p>${escapeHtml(greeting)}</p>`,
    paragraphs,
    `<p>${REPLY_SIGNATURE.map(escapeHtml).join('<br>')}</p>`,
    `<p style="color:#64748b;font-size:12px">${escapeHtml(reference)}</p>`,
  ].join('\n');

  return {
    to: toHeaderValue(input.to),
    from: toHeaderValue(input.from),
    replyTo: toHeaderValue(input.replyTo),
    subject: toHeaderValue(input.subject),
    text,
    html,
  };
};
