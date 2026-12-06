'use client';

import React, { useActionState } from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { forgotPasswordAction, type ActionState } from '@/actions/auth';

const initialState: ActionState = {};

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(forgotPasswordAction, initialState);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-white">Reset Password</h1>
          <p className="mt-1 text-sm text-slate-400">Enter your email to receive a password reset link.</p>
        </div>

        <form action={formAction} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
              Email Address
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
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div aria-live="polite">
            {state.error && <p className="text-xs text-rose-400">{state.error}</p>}
            {state.success && <p className="text-xs text-emerald-400">{state.success}</p>}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            {isPending ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <div className="text-center">
          <Link href="/login" className="text-xs text-slate-400 hover:text-white">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
