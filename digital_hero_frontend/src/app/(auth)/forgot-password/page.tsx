'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseBrowserClient();
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (err) setError(err.message);
    else setSent(true);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-rule bg-cream p-7 space-y-4">
        <h1 className="font-display text-2xl font-bold">Reset Password</h1>
        {error && <div className="rounded bg-red-50 p-3 text-xs text-red-900">{error}</div>}
        {sent ? (
          <div className="rounded bg-emerald-50 p-3 text-xs text-emerald-900">
            Password reset link sent to {email}.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              required
              placeholder="you@studio.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-rule bg-white px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-obsidian py-2.5 text-sm font-semibold text-white"
            >
              Send Reset Link
            </button>
          </form>
        )}
        <Link href="/login" className="block text-center text-xs font-semibold text-forest">
          ← Back to Sign In
        </Link>
      </div>
    </div>
  );
}
