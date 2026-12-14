import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Coins, TrendingUp, Users, Sparkles, CheckCircle2 } from 'lucide-react';

interface AuthShellProps {
  mode: 'login' | 'register';
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ mode, title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050914] text-slate-100">
      {/* Ambient background glow & subtle grid */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 auth-grid-bg opacity-60" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 -left-32 h-[34rem] w-[34rem] rounded-full bg-emerald-500/15 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-40 -right-24 h-[32rem] w-[32rem] rounded-full bg-cyan-500/12 blur-[130px]"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Demo Prototype Banner */}
        <div className="mb-6 flex justify-center lg:justify-start">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300 shadow-sm backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <span>Demo Prototype Website for Client</span>
          </div>
        </div>

        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Form Column (First in DOM for mobile ergonomics, right on desktop) */}
          <div className="lg:col-span-6 lg:order-2">
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-900/80 shadow-[0_24px_80px_-16px_rgba(16,185,129,0.22)] backdrop-blur-2xl">
              <div
                aria-hidden="true"
                className="h-1 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400"
              />

              <div className="p-6 sm:p-8">
                {/* Mobile Brand Header */}
                <div className="mb-5 flex items-center gap-3 lg:hidden">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 to-teal-500/10 text-emerald-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-base font-bold tracking-tight text-white">ApexYield Capital</p>
                    <p className="text-[11px] text-slate-400">Centralized Coin Staking Ledger</p>
                  </div>
                </div>

                {/* Segmented Mode Switcher */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-slate-950/80 p-1"
                >
                  <Link
                    href="/login"
                    role="tab"
                    aria-selected={mode === 'login'}
                    className={`rounded-lg py-2 text-center text-xs font-semibold transition ${
                      mode === 'login'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    role="tab"
                    aria-selected={mode === 'register'}
                    className={`rounded-lg py-2 text-center text-xs font-semibold transition ${
                      mode === 'register'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Create Account
                  </Link>
                </div>

                <div className="mb-6">
                  <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
                  <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
                </div>

                {children}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <Link href="/legal/terms" className="transition hover:text-slate-300">
                Terms of Service
              </Link>
              <span aria-hidden="true" className="text-slate-700">•</span>
              <Link href="/legal/privacy" className="transition hover:text-slate-300">
                Privacy Policy
              </Link>
              <span aria-hidden="true" className="text-slate-700">•</span>
              <Link href="/legal/risk-disclosure" className="transition hover:text-slate-300">
                Risk Disclosure
              </Link>
            </div>
          </div>

          {/* Showcase Column (Left on desktop, below form on mobile) */}
          <div className="lg:col-span-6 lg:order-1 space-y-7">
            <div className="hidden lg:flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/25 to-cyan-500/10 text-emerald-400 shadow-lg shadow-emerald-500/10">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xl font-bold tracking-tight text-white">ApexYield Capital</p>
                <p className="text-xs font-medium text-emerald-400/90">Centralized Coin Staking &amp; Yield Platform</p>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:leading-[1.15]">
                Institutional-grade{' '}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
                  coin staking
                </span>{' '}
                &amp; fixed-yield accounting.
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
                Track staked principal, automated daily yield accruals, and multi-tier referral commissions inside a unified, auditable ledger.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-md transition hover:border-emerald-400/30 hover:bg-white/[0.05]">
                <div className="mb-2.5 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Coins className="h-4 w-4" />
                </div>
                <p className="text-xs font-medium text-slate-400">Staking Tiers</p>
                <p className="mt-0.5 text-lg font-bold text-white tabular-nums">Up to 24.5% APY</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-md transition hover:border-teal-400/30 hover:bg-white/[0.05]">
                <div className="mb-2.5 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/15 text-teal-400">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <p className="text-xs font-medium text-slate-400">Yield Engine</p>
                <p className="mt-0.5 text-lg font-bold text-white">Daily Accrual</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-md transition hover:border-cyan-400/30 hover:bg-white/[0.05]">
                <div className="mb-2.5 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
                  <Users className="h-4 w-4" />
                </div>
                <p className="text-xs font-medium text-slate-400">Team Network</p>
                <p className="mt-0.5 text-lg font-bold text-white">Multi-Tier Bonus</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Double-Entry Ledger
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Role-Based Security
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Real-Time Audit Logs
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
