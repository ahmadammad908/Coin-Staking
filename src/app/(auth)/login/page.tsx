'use client';

import React, { Suspense, useActionState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ShieldCheck, ArrowRight, Lock } from 'lucide-react';
import { loginAction, type ActionState } from '@/actions/auth';

const initialState: ActionState = {};

function LoginForm() {
  const searchParams = useSearchParams();
  const [state, formAction, isPending] = useActionState(loginAction, initialState);

  const queryError = searchParams.get('error');
  const isSuspended = searchParams.get('suspended') === '1';
  const isReset = searchParams.get('reset') === '1';
  const isVerified = searchParams.get('verified') === '1';

  const bannerError =
    state.error ??
    (isSuspended
      ? 'Your account is currently suspended.'
      : queryError === 'auth_callback_failed'
      ? 'Email verification link expired or invalid. Please sign in or request a new link.'
      : queryError === 'profile_unavailable'
      ? 'Unable to load your profile. Ensure database migrations (0001–0005) have been run in Supabase.'
      : undefined);

  return (
    <form action={formAction} className="space-y-4">
      {isVerified && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          Email confirmed! Please sign in with your email and password to open your dashboard.
        </div>
      )}
      {isReset && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          Password updated successfully. Please sign in.
        </div>
      )}

      <div>
        <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
          Email Address <span aria-hidden="true" className="text-rose-400">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
            Password <span aria-hidden="true" className="text-rose-400">*</span>
          </label>
          <Link href="/forgot-password" className="text-xs text-emerald-400 hover:text-emerald-300">
            Forgot password?
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
      </div>

      <div aria-live="polite">
        {bannerError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {bannerError}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
      >
        <Lock className="h-4 w-4" />
        {isPending ? 'Signing in...' : 'Sign In'}
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">ApexYield Capital</h1>
          <p className="mt-1 text-sm text-slate-400">Sign in to your centralized financial ledger</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl">
          <Suspense fallback={<div className="text-sm text-slate-400">Loading sign-in form...</div>}>
            <LoginForm />
          </Suspense>

          <p className="mt-6 text-center text-xs text-slate-400">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="font-medium text-emerald-400 hover:text-emerald-300">
              Create account
            </Link>
          </p>
        </div>

        <div className="flex justify-center gap-4 text-xs text-slate-500">
          <Link href="/legal/terms" className="hover:text-slate-300">Terms</Link>
          <Link href="/legal/privacy" className="hover:text-slate-300">Privacy</Link>
          <Link href="/legal/risk-disclosure" className="hover:text-slate-300">Risk Disclosure</Link>
        </div>
      </div>
    </div>
  );
}
