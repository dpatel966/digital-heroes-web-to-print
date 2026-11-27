'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useAuth } from '@/contexts/AuthContext';
import { registerSchema, type RegisterFormValues } from '@/lib/validators';

export default function RegisterPage() {
  const { signUp, configured } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const res = await signUp(values.full_name, values.email, values.password);
      if (res.needsConfirmation) {
        setInfo('Account created. Confirm your email via the link sent by Supabase, then sign in.');
      } else {
        router.push('/customer/dashboard');
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-rule bg-cream p-7 shadow-sm space-y-5">
        <div>
          <span className="font-mono text-xs uppercase text-forest">New Customer Account</span>
          <h1 className="mt-1 font-display text-2xl font-bold">Register with Digital Heroes</h1>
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
        {info && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium">Full Name / Brand</label>
            <input
              type="text"
              {...register('full_name')}
              className="mt-1 w-full rounded-lg border border-rule bg-white px-3.5 py-2 text-sm"
            />
            {errors.full_name && <p className="mt-1 text-xs text-red-700">{errors.full_name.message}</p>}
          </div>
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-copper-bright py-2.5 text-sm font-semibold text-white hover:bg-copper disabled:opacity-50"
          >
            {isSubmitting ? 'Creating account...' : 'Create Customer Account'}
          </button>
        </form>

        <p className="text-center text-xs text-obsidian/70">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-copper-bright hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
