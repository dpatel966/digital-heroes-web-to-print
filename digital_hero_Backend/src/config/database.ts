import { getSupabaseAdmin } from './supabase.js';

export const db = {
  get client() {
    return getSupabaseAdmin();
  },
};
