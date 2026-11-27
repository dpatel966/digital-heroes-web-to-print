import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';

export const authRepository = {
  async findProfileById(userId: string) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (error || !data) throw new AppError(404, 'Profile not found');
    return data;
  },
};
