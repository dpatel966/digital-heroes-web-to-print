import type { FastifyRequest } from 'fastify';
import { getSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../shared/errors/app-error.js';
import type { AuthenticatedActor, RoleCode } from '../shared/types/common.js';

declare module 'fastify' {
  interface FastifyRequest {
    actor?: AuthenticatedActor;
  }
}

export async function resolveActorFromToken(authHeader?: string): Promise<AuthenticatedActor | null> {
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, is_active')
    .eq('id', authData.user.id)
    .single();

  const { data: roleRows } = await supabase
    .from('user_roles')
    .select('role:roles(code)')
    .eq('user_id', authData.user.id);

  const roles: RoleCode[] = [];
  for (const row of roleRows ?? []) {
    const code = (row as { role?: { code?: RoleCode } }).role?.code;
    if (code) roles.push(code);
  }
  if (roles.length === 0) roles.push('customer');

  const primaryRole: RoleCode = roles.includes('admin') ? 'admin' : 'customer';

  return {
    id: authData.user.id,
    email: profile?.email ?? authData.user.email ?? '',
    fullName: profile?.full_name ?? '',
    roles,
    primaryRole,
    isActive: profile ? Boolean(profile.is_active) : true,
  };
}

export async function authenticate(request: FastifyRequest): Promise<void> {
  const actor = await resolveActorFromToken(request.headers.authorization);
  if (!actor) {
    throw new AppError(401, 'Authentication required. Provide a valid Bearer token.', undefined, 'UNAUTHORIZED');
  }
  if (!actor.isActive) {
    throw new AppError(403, 'User account is deactivated.', undefined, 'ACCOUNT_DISABLED');
  }
  request.actor = actor;
}

export async function optionalAuthenticate(request: FastifyRequest): Promise<void> {
  try {
    const actor = await resolveActorFromToken(request.headers.authorization);
    if (actor && actor.isActive) {
      request.actor = actor;
    }
  } catch {
    // Public fallback for visitors
  }
}
