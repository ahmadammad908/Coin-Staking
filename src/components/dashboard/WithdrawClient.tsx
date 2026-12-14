'use client';

import React, { useActionState, useState } from 'react';
import { ArrowUpCircle, ShieldCheck } from 'lucide-react';
import {
  bindWithdrawalAddressAction,
  requestWithdrawalAction,
  type UserActionResult,
} from '@/actions/user';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

interface WithdrawalItem {
  id: string;
  amount: number;
  fee_amount: number;
  net_amount: number;
  destination_address: string;
  status: string;
  external_reference: string | null;
  rejection_reason: string | null;
  created_at: string;
}

const initialState: UserActionResult = {};

export function WithdrawClient({
  availableBalance,
  pendingReserve,
  boundAddress,
  allowAddressUpdate,
  minUsd,
  maxUsd,
  feePct,
  withdrawals,
}: {
  availableBalance: number;
  pendingReserve: number;
  boundAddress: string | null;
  allowAddressUpdate: boolean;
  minUsd: number;
  maxUsd: number;
  feePct: number;
  withdrawals: WithdrawalItem[];
}) {
  const [addrState, addrAction, addrPending] = useActionState(bindWithdrawalAddressAction, initialState);
  const [wdState, wdAction, wdPending] = useActionState(requestWithdrawalAction, initialState);
  const [amountInput, setAmountInput] = useState<string>('');

  const numericAmt = Number(amountInput) || 0;
  const estFee = numericAmt * (feePct / 100);
  const estNet = Math.max(0, numericAmt - estFee);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manual Withdrawal</h1>
        <p className="text-sm text-slate-500">
          Bind your payout address and submit a withdrawal request. Requested funds are atomically reserved until processed.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bind Withdrawal Address */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">1. Payout Address Binding</h2>
            {boundAddress && <Badge tone="emerald">Bound</Badge>}
          </div>

          <form action={addrAction} className="space-y-4">
            <div>
              <label htmlFor="withdrawalAddress" className="block text-xs font-medium uppercase text-slate-600">
                Your Payout Address
              </label>
              <input
                id="withdrawalAddress"
                name="withdrawalAddress"
                type="text"
                required
                defaultValue={boundAddress ?? ''}
                disabled={Boolean(boundAddress && !allowAddressUpdate)}
                placeholder="Enter your payout account / address"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
              />
              {boundAddress && !allowAddressUpdate && (
                <p className="mt-1 text-xs text-slate-500">
                  Address updates are locked by platform policy. Contact support to change.
                </p>
              )}
            </div>

            <div aria-live="polite">
              {addrState.error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {addrState.error}
                </div>
              )}
              {addrState.success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                  {addrState.success}
                </div>
              )}
            </div>

            {(!boundAddress || allowAddressUpdate) && (
              <button
                type="submit"
                disabled={addrPending}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                {addrPending ? 'Saving...' : boundAddress ? 'Update Payout Address' : 'Bind Payout Address'}
              </button>
            )}
          </form>
        </div>

        {/* Request Withdrawal */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">2. Request Withdrawal</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              Available: <strong className="text-emerald-700">{formatUsd(availableBalance)}</strong>
            </span>
          </div>

          <form action={wdAction} className="space-y-4">
            <div>
              <label htmlFor="wd-amount" className="block text-xs font-medium uppercase text-slate-600">
                Withdrawal Amount (USD)
              </label>
              <input
                id="wd-amount"
                name="amount"
                type="number"
                step="0.01"
                min={minUsd}
                max={Math.min(maxUsd, availableBalance)}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                disabled={!boundAddress}
                placeholder="100.00"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
              />
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Limits: {formatUsd(minUsd)} – {formatUsd(maxUsd)} &bull; Pending Reserve: {formatUsd(pendingReserve)}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
              <div>
                <span className="text-slate-500">Fee ({feePct}%)</span>
                <p className="mt-0.5 font-semibold tabular-nums">{formatUsd(estFee)}</p>
              </div>
              <div>
                <span className="text-slate-500">Estimated Net Payout</span>
                <p className="mt-0.5 font-bold text-emerald-700 tabular-nums">{formatUsd(estNet)}</p>
              </div>
            </div>

            <div aria-live="polite">
              {wdState.error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {wdState.error}
                </div>
              )}
              {wdState.success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                  {wdState.success}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!boundAddress || wdPending || availableBalance < minUsd}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              <ArrowUpCircle className="h-4 w-4" />
              {wdPending ? 'Reserving...' : 'Submit Withdrawal Request'}
            </button>
          </form>
        </div>
      </div>

      {/* Withdrawal History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Your Withdrawal Requests</h2>
        {withdrawals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No withdrawal requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Requested</th>
                  <th className="py-2.5 pr-4">Fee</th>
                  <th className="py-2.5 pr-4">Net Payout</th>
                  <th className="py-2.5 pr-4">Destination</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Reference / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(w.created_at)}</td>
                    <td className="py-3 pr-4 tabular-nums font-medium">{formatUsd(w.amount)}</td>
                    <td className="py-3 pr-4 tabular-nums text-slate-500">{formatUsd(w.fee_amount)}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold">{formatUsd(w.net_amount)}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600 max-w-[160px] truncate">
                      {w.destination_address}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={statusTone(w.status)}>{w.status}</Badge>
                    </td>
                    <td className="py-3 text-xs text-slate-500">
                      {w.external_reference ?? w.rejection_reason ?? '—'}
                    </td>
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
