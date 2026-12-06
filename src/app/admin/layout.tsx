import React from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  ArrowDownCircle,
  ArrowUpCircle,
  Sliders,
  Settings,
  ScrollText,
  ArrowLeft,
} from 'lucide-react';
import { requireAdmin } from '@/lib/auth/guards';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users & Accounts', icon: Users },
  { href: '/admin/deposits', label: 'Deposits', icon: ArrowDownCircle },
  { href: '/admin/withdrawals', label: 'Withdrawals', icon: ArrowUpCircle },
  { href: '/admin/plans', label: 'Plans & Coin Price', icon: Sliders },
  { href: '/admin/settings', label: 'Platform Settings', icon: Settings },
  { href: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();

  return (
    <div className="min-h-screen flex bg-slate-100">
      <aside className="hidden md:flex md:w-64 md:flex-col bg-slate-950 text-slate-200">
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <span className="font-semibold text-white">Admin Console</span>
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
            RBAC
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
              >
                <Icon className="h-4 w-4 text-slate-400" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 space-y-3">
          <p className="text-xs text-slate-400 truncate">Admin: {profile.email}</p>
          <Link
            href="/"
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            User Dashboard
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-900">Centralized Ledger Administration</span>
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <Link href="/admin" className="text-xs font-medium text-slate-700 underline">Menu</Link>
            <Link href="/" className="text-xs font-medium text-emerald-700 underline">User App</Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
