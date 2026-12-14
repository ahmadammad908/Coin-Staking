'use client';

import React, { useActionState } from 'react';
import { UploadCloud, Wallet, Info, FileCheck2 } from 'lucide-react';
import { submitDepositAction, type UserActionResult } from '@/actions/user';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';
import { CopyField } from '@/components/dashboard/CopyField';

interface DepositItem {
  id: string;
  amount: number;
  network_label: string;
  status: string;
  rejection_reason: string | null;
  created_at: string;
}

const initialState: UserActionResult = {};

export function DepositClient({
  companyAddress,
  networkLabel,
  minUsd,
  maxUsd,
  deposits,
}: {
  companyAddress: string;
  networkLabel: string;
  minUsd: number;
  maxUsd: number;
  deposits: DepositItem[];
}) {
  const [state, formAction, isPending] = useActionState(submitDepositAction, initialState);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Manual Deposit</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Transfer funds to the official platform deposit address and upload proof of payment for admin verification.
        </p>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Step 1: Platform Deposit Address */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Wallet className="h-4 w-4" />
              </div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                1. Platform Deposit Address
              </h2>
            </div>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              {networkLabel}
            </span>
          </div>

          <CopyField label="Company Deposit Address" value={companyAddress} />

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Deposits are manually verified by an administrator. Your Available Withdrawal Balance is credited only after approval.
            </span>
          </div>
        </div>

        {/* Step 2: Submit Deposit Proof */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              2. Submit Deposit Proof
            </h2>
          </div>

          <form action={formAction} className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <label htmlFor="amount" className="block text-xs font-medium uppercase tracking-wide text-slate-600">
                  Deposit Amount (USD)
                </label>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {formatUsd(minUsd)} – {formatUsd(maxUsd)}
                </span>
              </div>
              <input
                id="amount"
                name="amount"
                type="number"
                step="0.01"
                min={minUsd}
                max={maxUsd}
                required
                placeholder="500.00"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label htmlFor="proofFile" className="block text-xs font-medium uppercase tracking-wide text-slate-600">
                Proof of Payment Screenshot
              </label>
              <p className="mt-0.5 text-[11px] text-slate-400">PNG, JPG, or WebP &bull; Max 5 MB</p>
              <div className="mt-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
                <input
                  id="proofFile"
                  name="proofFile"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  required
                  className="block w-full min-w-0 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 file:shadow-xs hover:file:bg-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="userNotes" className="block text-xs font-medium uppercase tracking-wide text-slate-600">
                Reference / Notes (Optional)
              </label>
              <textarea
                id="userNotes"
                name="userNotes"
                rows={2}
                placeholder="Transaction reference or sender note..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div aria-live="polite">
              {state.error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {state.error}
                </div>
              )}
              {state.success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                  {state.success}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-60"
            >
              <UploadCloud className="h-4 w-4 shrink-0" />
              {isPending ? 'Submitting...' : 'Submit Deposit Request'}
            </button>
          </form>
        </div>
      </div>

      {/* Deposit History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <h2 className="mb-4 text-sm sm:text-base font-semibold text-slate-900">Your Deposit Requests</h2>
        {deposits.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No deposit requests submitted yet.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {deposits.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 tabular-nums">{formatUsd(d.amount)}</span>
                    <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>{d.network_label}</span>
                    <span>{formatDate(d.created_at)}</span>
                  </div>
                  {d.rejection_reason && (
                    <p className="rounded-lg bg-white px-2.5 py-1.5 text-xs text-slate-600 border border-slate-200/70">
                      {d.rejection_reason}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Channel</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Notes / Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deposits.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">{formatDate(d.created_at)}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold whitespace-nowrap">{formatUsd(d.amount)}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{d.network_label}</td>
                      <td className="py-3 pr-4">
                        <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                      </td>
                      <td className="py-3 text-xs text-slate-500">{d.rejection_reason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
