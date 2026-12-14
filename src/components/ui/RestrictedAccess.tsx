'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { ShieldAlert, Lock, X, ArrowLeft } from 'lucide-react';

interface RestrictedAccessCardProps {
  onClose?: () => void;
  showBackLink?: boolean;
}

export function RestrictedAccessCard({ onClose, showBackLink = false }: RestrictedAccessCardProps) {
  return (
    <div className="animate-restricted-enter relative w-full max-w-md overflow-hidden rounded-3xl border border-rose-500/40 bg-gradient-to-b from-slate-950 via-slate-900 to-rose-950/90 text-white shadow-[0_24px_80px_-12px_rgba(244,63,94,0.5)]">
      {/* Top animated crimson accent bar */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-rose-600 via-red-400 to-rose-600"
      />

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close restricted access dialog"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/50"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <div className="p-6 sm:p-8 text-center">
        {/* Pulsing red icon lockup */}
        <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-ping rounded-full bg-rose-500/25"
          />
          <span
            aria-hidden="true"
            className="absolute inset-2 animate-pulse rounded-full border border-rose-500/40 bg-rose-500/15"
          />
          <div className="animate-restricted-shake relative flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/50 bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-lg shadow-rose-600/40">
            <ShieldAlert className="h-7 w-7" />
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
          <Lock className="h-3 w-3" />
          <span>Access Restricted</span>
        </div>

        <h2 className="mt-4 text-xl font-bold tracking-tight text-white sm:text-2xl">
          Restricted Access
        </h2>
        <p className="mt-2 text-sm font-medium text-rose-200">
          Please contact admin to give you access.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Your account does not currently have administrator permissions for the Admin Panel.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:from-rose-500 hover:to-red-500 focus:outline-none focus:ring-2 focus:ring-rose-400/50"
            >
              Got It
            </button>
          )}
          {showBackLink && (
            <Link
              href="/"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:from-rose-500 hover:to-red-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

interface RestrictedAccessModalProps {
  open: boolean;
  onClose: () => void;
}

export function RestrictedAccessModal({ open, onClose }: RestrictedAccessModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Restricted Access"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm transition-opacity"
      />
      <div className="relative z-10 w-full max-w-md">
        <RestrictedAccessCard onClose={onClose} />
      </div>
    </div>
  );
}
