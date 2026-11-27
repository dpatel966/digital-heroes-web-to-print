'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import type { RoleCode } from '@/types/domain';

export function RoleGuard({
  children,
  requiredRole,
}: {
  children: React.ReactNode;
  requiredRole?: RoleCode;
}) {
  const { user, roles, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, pathname, router]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-lg border border-rule bg-cream px-6 py-4 font-mono text-xs">
          Verifying authentication...
        </div>
      </div>
    );
  }

  if (!user) return null;

  if (requiredRole && !roles.includes(requiredRole)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-xl border border-red-300 bg-red-50 p-8">
          <h1 className="font-display text-xl font-bold text-red-900">Access Denied</h1>
          <p className="mt-2 text-sm text-red-800">
            This console requires <strong>{requiredRole}</strong> privileges verified by the backend.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
