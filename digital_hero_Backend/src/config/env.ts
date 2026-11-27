import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASSWORD: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('orders@digitalheroes.co.in'),
});

const parsed = envSchema.parse(process.env);

export const env = {
  port: parsed.PORT,
  nodeEnv: parsed.NODE_ENV,
  frontendUrl: parsed.FRONTEND_URL,
  supabaseUrl: parsed.SUPABASE_URL.trim(),
  supabaseAnonKey: parsed.SUPABASE_ANON_KEY.trim(),
  supabaseServiceRoleKey: parsed.SUPABASE_SERVICE_ROLE_KEY.trim(),
  stripeSecretKey: parsed.STRIPE_SECRET_KEY.trim(),
  stripeWebhookSecret: parsed.STRIPE_WEBHOOK_SECRET.trim(),
  smtpHost: parsed.SMTP_HOST.trim(),
  smtpPort: parsed.SMTP_PORT,
  smtpUser: parsed.SMTP_USER.trim(),
  smtpPassword: parsed.SMTP_PASSWORD.trim(),
  emailFrom: parsed.EMAIL_FROM.trim(),
};

export function validateStartupEnv(): void {
  const missing: string[] = [];
  if (!env.supabaseUrl) missing.push('SUPABASE_URL');
  if (!env.supabaseServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');

  if (missing.length > 0 && env.nodeEnv === 'production') {
    throw new Error(`Missing required environment variables in production: ${missing.join(', ')}`);
  }
  if (missing.length > 0) {
    console.warn(
      `[ENV WARN] Missing Supabase credentials (${missing.join(', ')}). Database calls will fail until .env is configured.`
    );
  }
}
