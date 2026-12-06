'use client';

import React, { useActionState } from 'react';
import { UploadCloud } from 'lucide-react';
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manual Deposit</h1>
        <p className="text-sm text-slate-500">
          Transfer funds to the official platform deposit address and upload proof of payment for admin verification.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">1. Platform Deposit Address</h2>
          <p className="text-xs text-slate-500">Network / Channel: <strong>{networkLabel}</strong></p>
          <CopyField label="Company Deposit Address" value={companyAddress} />
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
            Deposits are manually verified by an administrator. Your Available Withdrawal Balance is credited only after approval.
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">2. Submit Deposit Proof</h2>
          <form action={formAction} className="space-y-4">
            <div>
              <label htmlFor="amount" className="block text-xs font-medium uppercase text-slate-600">
                Deposit Amount (USD)
              </label>
              <input
                id="amount"
                name="amount"
                type="number"
                step="0.01"
                min={minUsd}
                max={maxUsd}
                required
                placeholder="500.00"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Limits: {formatUsd(minUsd)} – {formatUsd(maxUsd)}
              </p>
            </div>

            <div>
              <label htmlFor="proofFile" className="block text-xs font-medium uppercase text-slate-600">
                Proof of Payment Screenshot (PNG, JPG, WebP &bull; Max 5 MB)
              </label>
              <input
                id="proofFile"
                name="proofFile"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                required
                className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>

            <div>
              <label htmlFor="userNotes" className="block text-xs font-medium uppercase text-slate-600">
                Reference / Notes (Optional)
              </label>
              <textarea
                id="userNotes"
                name="userNotes"
                rows={2}
                placeholder="Transaction reference or sender note..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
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
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
            >
              <UploadCloud className="h-4 w-4" />
              {isPending ? 'Submitting...' : 'Submit Deposit Request'}
            </button>
          </form>
        </div>
      </div>

      {/* Deposit History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Your Deposit Requests</h2>
        {deposits.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No deposit requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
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
                    <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(d.created_at)}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold">{formatUsd(d.amount)}</td>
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
        )}
      </div>
    </div>
  );
}
