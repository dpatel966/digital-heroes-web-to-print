import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../shared/errors/app-error.js';
import { env } from './env.js';

let adminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new AppError(
      503,
      'Supabase backend credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured.'
    );
  }
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return adminClient;
}
