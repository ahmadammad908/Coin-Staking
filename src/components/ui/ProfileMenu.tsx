'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, FileSpreadsheet, LogOut, ShieldAlert } from 'lucide-react';
import { logoutAction } from '@/actions/auth';

interface ProfileMenuProps {
  name: string;
  email: string;
  role?: 'USER' | 'ADMIN';
  kycStatus?: string;
  accent?: 'emerald' | 'indigo';
}

export function ProfileMenu({
  name,
  email,
  role = 'USER',
  kycStatus,
  accent = 'emerald',
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const initial = (name || email || 'U').slice(0, 1).toUpperCase();
  const avatarGradient =
    accent === 'indigo'
      ? 'from-indigo-500 to-purple-600'
      : 'from-emerald-500 to-teal-600';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open profile menu"
        className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-1 pr-2 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      >
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${avatarGradient} text-xs font-bold text-white`}
        >
          {initial}
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2.5 w-64 origin-top-right rounded-2xl border border-slate-200 bg-white p-3 shadow-xl ring-1 ring-slate-900/5 z-50"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3 px-1">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${avatarGradient} text-sm font-bold text-white`}
            >
              {initial}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{name}</p>
              <p className="text-xs text-slate-500 truncate">{email}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 py-2.5 px-1 border-b border-slate-100">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
              {role}
            </span>
            {kycStatus && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  kycStatus === 'VERIFIED'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                KYC: {kycStatus}
              </span>
            )}
          </div>

          <div className="pt-2 space-y-1">
            <Link
              href="/summary"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-400" />
              Account Summary
            </Link>

            {role === 'ADMIN' && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-amber-700 transition hover:bg-amber-50"
              >
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                Admin Console
              </Link>
            )}

            <form action={logoutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
