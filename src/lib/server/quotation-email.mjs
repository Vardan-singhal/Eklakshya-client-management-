import nodemailer from 'nodemailer';
import { QuotationError, validEmail } from '../quotations/model.mjs';

export function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM_EMAIL);
}
export async function sendQuotationEmail({ to, subject, body, pdf, filename }) {
  if (!smtpConfigured())
    throw new QuotationError('Email is not configured. Ask the administrator to configure SMTP.', 503);
  if (!validEmail(to) || !validEmail(process.env.SMTP_FROM_EMAIL))
    throw new QuotationError('A valid recipient and SMTP sender email are required.');
  if (
    !subject?.trim() ||
    subject.length > 300 ||
    /[\r\n]/.test(subject) ||
    !body?.trim() ||
    body.length > 20000
  )
    throw new QuotationError(
      'Provide a subject (up to 300 characters) and message (up to 20,000 characters).',
    );
  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new QuotationError('SMTP port is not configured correctly.', 503);
  const local = ['127.0.0.1', 'localhost', '::1'].includes(process.env.SMTP_HOST);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: !local && port !== 465,
    ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } } : {}),
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    const result = await transport.sendMail({
      from: {
        name: process.env.SMTP_FROM_NAME || 'Eklakshya Solutions',
        address: process.env.SMTP_FROM_EMAIL,
      },
      to,
      subject,
      text: body,
      attachments: [{ filename, content: pdf, contentType: 'application/pdf' }],
    });
    if (!result.accepted?.length || result.rejected?.length) throw new Error('SMTP recipient rejected.');
    return { messageId: result.messageId, outcome: 'smtp_accepted' };
  } catch {
    throw new QuotationError(
      'The email server could not accept this message. Check SMTP configuration and try again.',
      502,
    );
  } finally {
    transport.close();
  }
}
