import { getSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../shared/errors/app-error.js';

export async function resolveActorFromToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const supabase = getSupabaseAdmin();
  const { data: authData, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !authData.user) {
    return null;
  }

  let { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, is_active')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (!profile) {
    const metaFullName =
      typeof authData.user.user_metadata?.full_name === 'string'
        ? authData.user.user_metadata.full_name
        : '';
    await supabase
      .from('profiles')
      .upsert(
        {
          id: authData.user.id,
          email: authData.user.email ?? '',
          full_name: metaFullName,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    const { data: ensuredProfile } = await supabase
      .from('profiles')
      .select('id, email, full_name, is_active')
      .eq('id', authData.user.id)
      .maybeSingle();
    profile = ensuredProfile ?? null;
  }

  let { data: roleRows } = await supabase
    .from('user_roles')
    .select('role:roles(code)')
    .eq('user_id', authData.user.id);

  if (!roleRows || roleRows.length === 0) {
    const { data: customerRole } = await supabase
      .from('roles')
      .select('id')
      .eq('code', 'customer')
      .maybeSingle();
    if (customerRole?.id && profile) {
      await supabase
        .from('user_roles')
        .upsert(
          { user_id: authData.user.id, role_id: customerRole.id },
          { onConflict: 'user_id,role_id', ignoreDuplicates: true }
        );
      const { data: refreshedRoles } = await supabase
        .from('user_roles')
        .select('role:roles(code)')
        .eq('user_id', authData.user.id);
      roleRows = refreshedRoles ?? [];
    }
  }

  const roles = [];
  for (const row of roleRows ?? []) {
    const code = row?.role?.code;
    if (code) roles.push(code);
  }
  if (roles.length === 0) roles.push('customer');

  const primaryRole = roles.includes('admin') ? 'admin' : 'customer';

  return {
    id: authData.user.id,
    email: profile?.email ?? authData.user.email ?? '',
    fullName: profile?.full_name ?? '',
    roles,
    primaryRole,
    isActive: profile ? Boolean(profile.is_active) : true,
  };
}

export async function authenticate(req, _res, next) {
  try {
    const actor = await resolveActorFromToken(req.headers.authorization);
    if (!actor) {
      return next(
        new AppError(401, 'Authentication required. Provide a valid Bearer token.', undefined, 'UNAUTHORIZED')
      );
    }
    if (!actor.isActive) {
      return next(new AppError(403, 'User account is deactivated.', undefined, 'ACCOUNT_DISABLED'));
    }
    req.actor = actor;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuthenticate(req, _res, next) {
  try {
    const actor = await resolveActorFromToken(req.headers.authorization);
    if (actor && actor.isActive) {
      req.actor = actor;
    }
  } catch {
    // Public fallback for visitors
  }
  next();
}
