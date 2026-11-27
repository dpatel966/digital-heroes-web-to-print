import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

class SmtpEmailAdapter {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPassword } : undefined,
    });
  }

  async send(input) {
    try {
      const info = await this.transporter.sendMail({
        from: env.emailFrom,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html ?? `<pre>${input.text}</pre>`,
      });
      return { provider: 'smtp', status: 'sent', messageId: info.messageId };
    } catch (err) {
      return {
        provider: 'smtp',
        status: 'failed',
        error: err instanceof Error ? err.message : 'SMTP delivery failed',
      };
    }
  }
}

class DevConsoleEmailAdapter {
  async send(input) {
    const id = `dev-mail-${Date.now()}`;
    console.info(`[EMAIL:DEV_MOCK] To=${input.to} | Subject="${input.subject}"\n${input.text}`);
    return { provider: 'dev_console', status: 'logged', messageId: id };
  }
}

export function getEmailAdapter() {
  if (env.smtpHost) {
    return new SmtpEmailAdapter();
  }
  return new DevConsoleEmailAdapter();
}
