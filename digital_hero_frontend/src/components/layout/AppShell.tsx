'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { items } = useCart();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    setOpen(false);
    router.push('/');
  };

  const navClass = (href: string) =>
    `text-sm font-medium transition-colors ${
      pathname === href ? 'text-copper-bright' : 'text-obsidian/80 hover:text-obsidian'
    }`;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-rule bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-obsidian font-display text-sm font-bold text-stonebase">
              DH
            </span>
            <div>
              <span className="block font-display text-base font-bold leading-none">
                Digital Heroes
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-widest text-forest-light">
                6 Print Divisions · India
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <Link href="/products" className={navClass('/products')}>
              Catalogue
            </Link>
            <Link href="/gallery" className={navClass('/gallery')}>
              Real Work
            </Link>
            <Link href="/pricing" className={navClass('/pricing')}>
              Calculator
            </Link>
            <Link href="/contact" className={navClass('/contact')}>
              Contact
            </Link>
            {user && (
              <Link href="/customer/dashboard" className={navClass('/customer/dashboard')}>
                Customer Portal
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/dashboard"
                className="inline-flex items-center gap-1.5 rounded-md border border-forest/30 bg-forest/10 px-2.5 py-1 text-xs font-semibold text-forest hover:bg-forest/15"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Console
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/customer/orders?cart=open"
              className="inline-flex items-center gap-2 rounded-md border border-rule bg-white px-3 py-1.5 text-sm font-medium hover:border-obsidian"
            >
              <ShoppingBag className="h-4 w-4 text-copper-bright" />
              <span className="hidden sm:inline">Cart</span>
              <span className="rounded bg-obsidian px-1.5 py-0.5 font-mono text-xs text-white">
                {items.length}
              </span>
            </Link>

            {user ? (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  href="/customer/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-sm font-medium"
                >
                  <User className="h-4 w-4 text-forest" />
                  <span className="max-w-[120px] truncate">
                    {profile?.full_name || user.email?.split('@')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-2 py-1 text-xs font-medium text-obsidian/70 hover:text-obsidian"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="hidden rounded-md bg-copper-bright px-4 py-2 text-sm font-semibold text-white hover:bg-copper md:inline-flex"
              >
                Sign In
              </Link>
            )}

            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="rounded-md border border-rule p-2 md:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-rule bg-cream px-4 py-4 md:hidden space-y-3">
            <Link href="/products" onClick={() => setOpen(false)} className="block text-sm font-medium">
              All Products
            </Link>
            <Link href="/gallery" onClick={() => setOpen(false)} className="block text-sm font-medium">
              Real-Work Gallery
            </Link>
            <Link href="/pricing" onClick={() => setOpen(false)} className="block text-sm font-medium">
              Instant Calculator
            </Link>
            <Link href="/customer/orders?cart=open" onClick={() => setOpen(false)} className="block text-sm font-medium">
              Cart & Checkout ({items.length})
            </Link>
            {user ? (
              <>
                <Link href="/customer/dashboard" onClick={() => setOpen(false)} className="block text-sm font-medium">
                  Customer Portal
                </Link>
                {isAdmin && (
                  <Link href="/admin/dashboard" onClick={() => setOpen(false)} className="block text-sm font-semibold text-forest">
                    Admin Console
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="text-sm font-medium text-red-700">
                  Sign Out
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex rounded-md bg-copper-bright px-4 py-2 text-sm font-semibold text-white"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-rule bg-obsidian text-stonebase/85">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-base font-bold text-white">Digital Heroes Print House</p>
            <p className="mt-1 font-mono text-xs text-stonebase/60">
              Next.js App Router · Express API · Supabase PostgreSQL · PDF-Lib + Sharp
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <Link href="/divisions/labels-stickers" className="hover:text-white">Labels</Link>
            <Link href="/divisions/race-event-numbers" className="hover:text-white">Race Bibs</Link>
            <Link href="/divisions/mtb-boards" className="hover:text-white">MTB Boards</Link>
            <Link href="/divisions/stamps" className="hover:text-white">Stamps</Link>
            <Link href="/divisions/trophies" className="hover:text-white">Trophies</Link>
            <Link href="/divisions/laser-cut-work" className="hover:text-white">Laser-Cut</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
