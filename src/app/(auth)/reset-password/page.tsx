'use client';

import React, { useActionState, useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { resetPasswordAction, type ActionState } from '@/actions/auth';
import { createClient } from '@/lib/supabase/client';

const initialState: ActionState = {};

export default function ResetPasswordPage() {
  const [state, formAction, isPending] = useActionState(resetPasswordAction, initialState);
  const [hashReady, setHashReady] = useState(false);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) {
      setHashReady(true);
      return;
    }
    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (accessToken && refreshToken) {
      const supabase = createClient();
      supabase.auth
        .setSession({ access_token: accessToken, refresh_token: refreshToken })
        .finally(() => setHashReady(true));
    } else {
      setHashReady(true);
    }
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-white">Set New Password</h1>
          <p className="mt-1 text-sm text-slate-400">Choose a strong password of at least 8 characters.</p>
        </div>

        <form action={formAction} className="space-y-4">
          <div>
            <label htmlFor="password" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
              New Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div aria-live="polite">
            {state.error && <p className="text-xs text-rose-400">{state.error}</p>}
          </div>

          <button
            type="submit"
            disabled={isPending || !hashReady}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {isPending ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
