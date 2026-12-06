'use client';

import React, { Suspense, useActionState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { signUpAction, type ActionState } from '@/actions/auth';

const initialState: ActionState = {};

function RegisterForm() {
  const searchParams = useSearchParams();
  const refParam = searchParams.get('ref') ?? '';
  const [state, formAction, isPending] = useActionState(signUpAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="fullName" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
          Full Name <span aria-hidden="true" className="text-rose-400">*</span>
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          required
          minLength={2}
          autoComplete="name"
          placeholder="Jane Doe"
          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
      </div>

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
        <label htmlFor="password" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
          Password <span aria-hidden="true" className="text-rose-400">*</span>
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          aria-describedby="pw-help"
          placeholder="Minimum 8 characters"
          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
        <span id="pw-help" className="mt-1 block text-xs text-slate-500">At least 8 characters.</span>
      </div>

      <div>
        <label htmlFor="sponsorCode" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
          Sponsor Referral Code (Optional)
        </label>
        <input
          id="sponsorCode"
          name="sponsorCode"
          type="text"
          defaultValue={refParam}
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="e.g. A1B2C3D4"
          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm uppercase text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
      </div>

      <div aria-live="polite">
        {state.error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {state.error}
          </div>
        )}
        {state.success && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            {state.success}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
      >
        <UserPlus className="h-4 w-4" />
        {isPending ? 'Creating account...' : 'Create Account'}
      </button>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">Create Your Account</h1>
          <p className="mt-1 text-sm text-slate-400">Centralized ledger-backed investment &amp; staking</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl">
          <Suspense fallback={<div className="text-sm text-slate-400">Loading registration form...</div>}>
            <RegisterForm />
          </Suspense>

          <p className="mt-6 text-center text-xs text-slate-400">
            Already registered?{' '}
            <Link href="/login" className="font-medium text-emerald-400 hover:text-emerald-300">
              Sign in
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
