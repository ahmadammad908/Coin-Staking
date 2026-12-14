'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Coins,
  TrendingUp,
  Users,
  FileSpreadsheet,
  ArrowDownCircle,
  ArrowUpCircle,
  History,
  ShieldAlert,
  Lock,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { logoutAction } from '@/actions/auth';
import { ProfileMenu } from '@/components/ui/ProfileMenu';
import { RestrictedAccessModal } from '@/components/ui/RestrictedAccess';
import type { AuthProfile } from '@/lib/auth/guards';

interface DashboardShellProps {
  profile: AuthProfile;
  platformName: string;
  announcement?: string | null;
  maintenanceMode?: boolean;
  maintenanceNotice?: string | null;
  children: React.ReactNode;
}

const PRIMARY_NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/staking', label: 'Staking', icon: Coins },
  { href: '/invested', label: 'Invested Amount', icon: TrendingUp },
  { href: '/commissions', label: 'Team Commission', icon: Users },
  { href: '/summary', label: 'Account Summary', icon: FileSpreadsheet },
];

const FUNDING_NAV = [
  { href: '/deposit', label: 'Deposit', icon: ArrowDownCircle },
  { href: '/withdraw', label: 'Withdraw', icon: ArrowUpCircle },
  { href: '/transactions', label: 'Transaction History', icon: History },
];

export function DashboardShell({
  profile,
  platformName,
  announcement,
  maintenanceMode,
  maintenanceNotice,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [restrictedOpen, setRestrictedOpen] = useState(false);

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="space-y-6">
      <div>
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Dashboard
        </p>
        <nav className="mt-2 space-y-1" aria-label="Primary dashboard sections">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div>
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Funding &amp; Ledger
        </p>
        <nav className="mt-2 space-y-1" aria-label="Funding and history">
          {FUNDING_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div>
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-amber-600">
          Administration
        </p>
        <div className="mt-2">
          {profile.role === 'ADMIN' ? (
            <Link
              href="/admin"
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Admin Panel</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                setRestrictedOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-lg border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-left text-sm font-semibold text-rose-700 transition hover:bg-rose-100/80"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
              <span>Admin Panel</span>
              <Lock className="ml-auto h-3.5 w-3.5 shrink-0 text-rose-500" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="block font-bold tracking-tight text-slate-900 leading-tight">{platformName}</span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-emerald-600">Ledger Portal</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">{renderNavLinks()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              <span className="font-semibold text-slate-900">{platformName}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5">
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-slate-200 p-4">
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 sm:px-6 lg:px-8 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-bold text-slate-900 lg:hidden">
              {platformName}
            </span>
            <span className="text-sm font-medium text-slate-500 hidden lg:inline truncate">
              Centralized Internal Ledger Account
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/deposit"
              className="whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              Deposit
            </Link>
            <Link
              href="/withdraw"
              className="hidden sm:inline-flex whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Withdraw
            </Link>

            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            <ProfileMenu
              name={profile.full_name}
              email={profile.email}
              role={profile.role}
              kycStatus={profile.kyc_status}
              accent="emerald"
            />
          </div>
        </header>

        {maintenanceMode && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 sm:px-6 lg:px-8">
            Maintenance Notice: {maintenanceNotice || 'Scheduled platform maintenance is active.'}
          </div>
        )}

        {announcement && (
          <div className="border-b border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900 sm:px-6 lg:px-8">
            {announcement}
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <p>&copy; {new Date().getFullYear()} {platformName}. Centralized ledger platform — no blockchain/on-chain execution.</p>
            <div className="flex gap-4">
              <Link href="/legal/terms" className="hover:text-slate-900">Terms</Link>
              <Link href="/legal/privacy" className="hover:text-slate-900">Privacy</Link>
              <Link href="/legal/risk-disclosure" className="hover:text-slate-900">Risk Disclosure</Link>
            </div>
          </div>
        </footer>
      </div>
      <RestrictedAccessModal open={restrictedOpen} onClose={() => setRestrictedOpen(false)} />
    </div>
  );
}
