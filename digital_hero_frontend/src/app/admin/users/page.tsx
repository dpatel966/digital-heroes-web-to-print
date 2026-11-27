'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { adminService } from '@/services/admin.service';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    return adminService
      .listUsers()
      .then((r) => setUsers(r.users))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load users'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void load();
  }, []);

  const toggle = async (id: string, patch: { is_active?: boolean; role?: 'customer' | 'admin' }) => {
    setBusyId(id);
    setError(null);
    try {
      await adminService.updateUser(id, patch);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="User & Role Management" subtitle="Manage customer accounts and administrator privileges">
      {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</div>}
      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl border border-rule bg-cream" />
      ) : users.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-cream p-10 text-center text-sm text-obsidian/70">
          No registered user accounts found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-rule bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-cream font-mono uppercase text-obsidian/70">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Roles</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const roleList = ((u.user_roles ?? []) as Array<{ role?: { code?: string } }>)
                  .map((r) => r.role?.code)
                  .filter(Boolean);
                const isAdmin = roleList.includes('admin');
                return (
                  <tr key={String(u.id)} className="border-b border-rule/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{String(u.full_name || '—')}</div>
                      <div className="font-mono text-[11px] text-obsidian/60">{String(u.email)}</div>
                    </td>
                    <td className="px-4 py-3 font-mono uppercase">{roleList.join(', ') || 'customer'}</td>
                    <td className="px-4 py-3 font-mono">{u.is_active ? 'Active' : 'Disabled'}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        disabled={busyId === String(u.id)}
                        onClick={() => void toggle(String(u.id), { role: isAdmin ? 'customer' : 'admin' })}
                        className="rounded border border-rule px-2.5 py-1 font-mono text-[11px] disabled:opacity-50"
                      >
                        Set {isAdmin ? 'Customer' : 'Admin'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === String(u.id)}
                        onClick={() => void toggle(String(u.id), { is_active: !u.is_active })}
                        className="rounded border border-rule px-2.5 py-1 font-mono text-[11px] disabled:opacity-50"
                      >
                        {u.is_active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
