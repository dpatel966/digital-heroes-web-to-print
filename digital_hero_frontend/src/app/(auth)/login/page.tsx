'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loginSchema, type LoginFormValues } from '@/lib/validators';

function LoginInner() {
  const { signIn, configured } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const redirect = search.get('redirect') || '/customer/dashboard';
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await signIn(values.email, values.password);
      router.push(redirect);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign in failed');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-rule bg-cream p-7 shadow-sm space-y-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-forest">
            <Lock className="h-4 w-4" /> Supabase Auth
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold">Sign in to Digital Heroes</h1>
          <p className="mt-1 text-xs text-obsidian/70">
            Access your saved designs, proofs, invoices, and one-click reorder portal.
          </p>
        </div>

        {!configured && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
          </div>
        )}

        {serverError && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium">Email</label>
            <input
              type="email"
              {...register('email')}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3.5 py-2 text-sm"
            />
            {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium">Password</label>
            <input
              type="password"
              {...register('password')}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3.5 py-2 text-sm"
            />
            {errors.password && <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>}
          </div>

          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs text-forest hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-copper-bright py-2.5 text-sm font-semibold text-white hover:bg-copper disabled:opacity-50"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-obsidian/70">
          New customer?{' '}
          <Link href="/register" className="font-semibold text-copper-bright hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-14 font-mono text-xs">Loading sign in...</div>}>
      <LoginInner />
    </Suspense>
  );
}
