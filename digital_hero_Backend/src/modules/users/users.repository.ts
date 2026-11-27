import { getSupabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { UpdateProfileInput } from './users.schema.js';

export const usersRepository = {
  async getById(userId: string) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .select('*, user_roles:user_roles!user_roles_user_id_fkey(role:roles(code, name))')
      .eq('id', userId)
      .single();
    if (error || !data) throw new AppError(404, 'User profile not found');
    return data;
  },

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .update(input)
      .eq('id', userId)
      .select('*')
      .single();
    if (error) throw new AppError(500, error.message);
    return data;
  },

  async listAll() {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .select('*, user_roles:user_roles!user_roles_user_id_fkey(role:roles(code, name))')
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, error.message);
    return data ?? [];
  },

  async setActive(userId: string, isActive: boolean) {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('profiles').update({ is_active: isActive }).eq('id', userId);
    if (error) throw new AppError(400, error.message);
  },

  async setPrimaryRole(userId: string, roleCode: 'customer' | 'admin', assignedBy: string) {
    const supabase = getSupabaseAdmin();
    const { data: role } = await supabase.from('roles').select('id').eq('code', roleCode).single();
    if (!role) throw new AppError(404, `Role ${roleCode} not found`);

    await supabase.from('user_roles').delete().eq('user_id', userId);
    const { error } = await supabase.from('user_roles').insert({
      user_id: userId,
      role_id: role.id,
      assigned_by: assignedBy,
    });
    if (error) throw new AppError(400, error.message);
  },
};
