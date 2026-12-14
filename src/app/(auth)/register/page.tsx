'use client';

import React, { Suspense, useActionState, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { User, Mail, Lock, Gift, Eye, EyeOff, UserPlus, ArrowRight, AlertCircle, CheckCircle2, MailCheck, Inbox, ShieldCheck } from 'lucide-react';
import { signUpAction, type ActionState } from '@/actions/auth';
import { AuthShell } from '@/components/auth/AuthShell';

const initialState: ActionState = {};

function RegisterForm() {
  const searchParams = useSearchParams();
  const refParam = searchParams.get('ref') ?? '';
  const [state, formAction, isPending] = useActionState(signUpAction, initialState);
  const [showPassword, setShowPassword] = useState(false);

  if (state.success) {
    return (
      <div className="space-y-6 py-2 text-center" aria-live="polite">
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-ping rounded-full bg-emerald-500/20"
          />
          <span
            aria-hidden="true"
            className="absolute inset-2 rounded-full border border-emerald-400/30 bg-emerald-500/10"
          />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/30">
            <MailCheck className="h-7 w-7" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Account Created</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Please check your email
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            We&apos;ve sent a confirmation link to{' '}
            {state.email ? (
              <span className="font-semibold text-emerald-300 break-all">{state.email}</span>
            ) : (
              'your email address'
            )}
            . Please confirm your email to activate your account and sign in.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 text-left space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Next Steps
          </p>
          <ul className="space-y-2.5 text-xs text-slate-300">
            <li className="flex items-start gap-2.5">
              <Inbox className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Open your email inbox and look for the verification message from <strong>Supabase Auth</strong>.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Click the <strong>Confirm your email</strong> link inside to verify your account.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>Don&apos;t see it? Check your <strong>Spam</strong> or <strong>Promotions</strong> folder.</span>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="auth-field">
        <label htmlFor="fullName" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Full Name <span aria-hidden="true" className="text-rose-400">*</span>
        </label>
        <div className="relative mt-1.5">
          <User
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            minLength={2}
            autoComplete="name"
            enterKeyHint="next"
            placeholder="Jane Doe"
            className="auth-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
          />
        </div>
        <div className="auth-error-msg mt-1.5 hidden items-center gap-1.5 text-xs text-rose-400">
          <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Please enter your full name (at least 2 characters).</span>
        </div>
      </div>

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
            className="auth-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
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
          <span id="pw-help" className="text-[11px] text-slate-400">
            Minimum 8 characters
          </span>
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
            minLength={8}
            autoComplete="new-password"
            enterKeyHint="next"
            aria-describedby="pw-help"
            placeholder="Create a strong password"
            className="auth-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-2.5 pl-10 pr-11 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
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
        <div className="auth-error-msg mt-1.5 hidden items-center gap-1.5 text-xs text-rose-400">
          <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Password must be at least 8 characters long.</span>
        </div>
      </div>

      <div>
        <label htmlFor="sponsorCode" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Sponsor Referral Code <span className="font-normal normal-case text-slate-500">(Optional)</span>
        </label>
        <div className="relative mt-1.5">
          <Gift
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            id="sponsorCode"
            name="sponsorCode"
            type="text"
            defaultValue={refParam}
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="done"
            placeholder="e.g. A1B2C3D4"
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-2.5 pl-10 pr-4 text-sm uppercase text-white placeholder-slate-500 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
          />
        </div>
      </div>

      <div aria-live="polite">
        {state.error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-300">
            <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{state.error}</span>
          </div>
        )}
        {state.success && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-300">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{state.success}</span>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:from-emerald-400 hover:to-teal-400 hover:shadow-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <UserPlus className="h-4 w-4" />
        <span>{isPending ? 'Creating account...' : 'Create Account'}</span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </button>

      <p className="text-center text-xs text-slate-400">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-emerald-400 transition hover:text-emerald-300">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <AuthShell
      mode="register"
      title="Create your account"
      subtitle="Join ApexYield Capital to start staking and earning daily yield."
    >
      <Suspense fallback={<div className="py-8 text-center text-sm text-slate-400">Loading registration form...</div>}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
