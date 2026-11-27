'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RoleGuard } from '@/components/common/RoleGuard';

const ADMIN_NAV = [
  { href: '/admin/dashboard', label: 'Overview' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/production', label: 'Production Queue' },
  { href: '/admin/reports', label: 'Reports & Xero' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/divisions', label: 'Divisions' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/materials', label: 'Materials' },
  { href: '/admin/templates', label: 'Templates' },
  { href: '/admin/pricing', label: 'Pricing' },
  { href: '/admin/gallery', label: 'Gallery' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/settings', label: 'Settings' },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <RoleGuard requiredRole="admin">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="border-b border-rule pb-4 space-y-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-forest">
              § 11 · Internal Admin & Production Console
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-xs text-obsidian/70">{subtitle}</p>}
          </div>

          <nav className="flex flex-wrap gap-1.5">
            {ADMIN_NAV.map((item) => {
              const active = pathname === item.href || (item.href !== '/admin/dashboard' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md border px-3 py-1.5 font-mono text-xs transition-colors ${
                    active
                      ? 'border-obsidian bg-obsidian text-white font-semibold'
                      : 'border-rule bg-cream text-obsidian/80 hover:border-obsidian'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {children}
      </div>
    </RoleGuard>
  );
}
