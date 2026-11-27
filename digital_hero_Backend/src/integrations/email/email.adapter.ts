import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

export interface EmailDispatchInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailDispatchResult {
  provider: 'smtp' | 'dev_console';
  status: 'sent' | 'logged' | 'failed';
  messageId?: string;
  error?: string;
}

export interface EmailAdapter {
  send(input: EmailDispatchInput): Promise<EmailDispatchResult>;
}

class SmtpEmailAdapter implements EmailAdapter {
  private transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPassword } : undefined,
  });

  async send(input: EmailDispatchInput): Promise<EmailDispatchResult> {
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

class DevConsoleEmailAdapter implements EmailAdapter {
  async send(input: EmailDispatchInput): Promise<EmailDispatchResult> {
    const id = `dev-mail-${Date.now()}`;
    console.info(`[EMAIL:DEV_MOCK] To=${input.to} | Subject="${input.subject}"\n${input.text}`);
    return { provider: 'dev_console', status: 'logged', messageId: id };
  }
}

export function getEmailAdapter(): EmailAdapter {
  if (env.smtpHost) {
    return new SmtpEmailAdapter();
  }
  return new DevConsoleEmailAdapter();
}
