import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured =
  Boolean(url) && Boolean(key) && !url.includes('placeholder');

let client: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (!client) {
    client = createClient(
      url || 'https://placeholder.supabase.co',
      key || 'placeholder-anon-key'
    );
  }
  return client;
}
