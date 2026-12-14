'use client';

import React, { Suspense, useActionState, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import { loginAction, type ActionState } from '@/actions/auth';
import { AuthShell } from '@/components/auth/AuthShell';

const initialState: ActionState = {};

function LoginForm() {
  const searchParams = useSearchParams();
  const [state, formAction, isPending] = useActionState(loginAction, initialState);
  const [showPassword, setShowPassword] = useState(false);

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
      : undefined);

  return (
    <form action={formAction} className="space-y-5">
      {isVerified && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>Email confirmed! Please sign in with your email and password to open your dashboard.</span>
        </div>
      )}
      {isReset && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>Password updated successfully. Please sign in.</span>
        </div>
      )}

      <div className="auth-field">
        <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Email Address <span aria-hidden="true" className="text-rose-400">*</span>
        </label>
        <div className="relative mt-1.5">
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="you@example.com"
            className="auth-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
          />
        </div>
        <div className="auth-error-msg mt-1.5 hidden items-center gap-1.5 text-xs text-rose-400">
          <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Enter an email address in the format you@example.com.</span>
        </div>
      </div>

      <div className="auth-field">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Password <span aria-hidden="true" className="text-rose-400">*</span>
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-emerald-400 transition hover:text-emerald-300"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative mt-1.5">
          <Lock
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            enterKeyHint="done"
            placeholder="Enter your password"
            className="auth-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-3 pl-10 pr-11 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-pressed={showPassword}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div aria-live="polite">
        {bannerError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-300">
            <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{bannerError}</span>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:from-emerald-400 hover:to-teal-400 hover:shadow-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Lock className="h-4 w-4" />
        <span>{isPending ? 'Signing in...' : 'Sign In'}</span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </button>

      <p className="text-center text-xs text-slate-400">
        New to ApexYield Capital?{' '}
        <Link href="/register" className="font-semibold text-emerald-400 transition hover:text-emerald-300">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      mode="login"
      title="Welcome back"
      subtitle="Sign in to access your staking portfolio and centralized ledger."
    >
      <Suspense fallback={<div className="py-8 text-center text-sm text-slate-400">Loading sign-in form...</div>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
