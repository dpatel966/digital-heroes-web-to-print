import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const packageEnvPath = path.resolve(configDir, '../../.env');
const cwdEnvPath = path.resolve(process.cwd(), '.env');
const resolvedEnvPath = fs.existsSync(packageEnvPath)
  ? packageEnvPath
  : fs.existsSync(cwdEnvPath)
    ? cwdEnvPath
    : null;

const TRACKED_ENV_KEYS = [
  'PORT',
  'NODE_ENV',
  'FRONTEND_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'EMAIL_FROM',
];

if (resolvedEnvPath) {
  for (const key of TRACKED_ENV_KEYS) {
    if (typeof process.env[key] === 'string' && process.env[key].trim() === '') {
      delete process.env[key];
    }
  }
  dotenv.config({ path: resolvedEnvPath });
}

function normalizeSupabaseUrl(raw) {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/\/rest\/v1$/i.test(trimmed)) {
    console.warn('[ENV WARN] SUPABASE_URL included "/rest/v1"; normalized to the base project URL.');
    return trimmed.replace(/\/rest\/v1$/i, '');
  }
  return trimmed;
}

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
  supabaseUrl: normalizeSupabaseUrl(parsed.SUPABASE_URL),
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

export function validateStartupEnv() {
  const missing = [];
  if (!env.supabaseUrl) missing.push('SUPABASE_URL');
  if (!env.supabaseServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');

  if (env.supabaseUrl && !/^https?:\/\//i.test(env.supabaseUrl)) {
    console.warn(
      '[ENV WARN] SUPABASE_URL must start with https:// (expected project base URL without /rest/v1/).'
    );
  }

  if (missing.length > 0 && env.nodeEnv === 'production') {
    throw new Error(`Missing required environment variables in production: ${missing.join(', ')}`);
  }
  if (missing.length > 0) {
    const envSource = resolvedEnvPath
      ? `loaded .env at ${resolvedEnvPath}, but required value(s) are empty`
      : `no .env file found beside package.json (${packageEnvPath})`;
    console.warn(
      `[ENV WARN] Missing Supabase credentials (${missing.join(', ')}; ${envSource}). Database calls will fail until configured.`
    );
  }
}
