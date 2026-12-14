'use client';

import React, { useActionState, useState } from 'react';
import { Coins, Info } from 'lucide-react';
import { purchaseStakingAction, type UserActionResult } from '@/actions/user';
import { formatCoin, formatDate, formatPrice, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';
import { ModalDialog } from '@/components/ui/ModalDialog';

interface StakingHolding {
  id: string;
  usd_amount: number;
  coin_quantity: number;
  purchase_price_usd: number;
  status: string;
  created_at: string;
}

interface StakingClientProps {
  availableBalance: number;
  coinSymbol: string;
  coinPrice: number;
  minUsd: number;
  maxUsd: number;
  totalCoins: number;
  originalCost: number;
  currentValue: number;
  holdings: StakingHolding[];
}

const initialState: UserActionResult = {};

export function StakingClient({
  availableBalance,
  coinSymbol,
  coinPrice,
  minUsd,
  maxUsd,
  totalCoins,
  originalCost,
  currentValue,
  holdings,
}: StakingClientProps) {
  const [usdInput, setUsdInput] = useState<string>('100');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(purchaseStakingAction, initialState);

  const numericUsd = Number(usdInput) || 0;
  const calculatedCoins = coinPrice > 0 ? numericUsd / coinPrice : 0;

  // Circular ring percentage: ratio of current staking value vs available + staking
  const totalBase = availableBalance + currentValue;
  const ringPct = totalBase > 0 ? Math.min(100, Math.round((currentValue / totalBase) * 100)) : 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (ringPct / 100) * circumference;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Coin Staking</h1>
        <p className="text-sm text-slate-500">
          Purchase and hold platform coins on our centralized ledger (separate from Investment Plans).
        </p>
      </div>

      {/* Explicit Admin-Configured Price Disclosure */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
        <div>
          <p className="font-semibold">Administrator-Configured Platform Price</p>
          <p className="mt-0.5 text-indigo-800">
            The current {coinSymbol} price of <strong className="tabular-nums">{formatPrice(coinPrice)}</strong> is an{' '}
            <strong>administrator-configured platform price</strong>, NOT a live market or external exchange price.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Circular Progress Ring & Valuation Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col items-center justify-center text-center space-y-4">
          <div className="relative h-36 w-36">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="12"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#4f46e5"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold tabular-nums text-slate-900">{ringPct}%</span>
              <span className="text-[11px] text-slate-500">Staked Share</span>
            </div>
          </div>

          <div className="w-full space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Coins Held</span>
              <span className="font-semibold tabular-nums">{formatCoin(totalCoins, coinSymbol)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Original Cost</span>
              <span className="font-semibold tabular-nums">{formatUsd(originalCost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Current USD Valuation</span>
              <span className="font-bold text-indigo-700 tabular-nums">{formatUsd(currentValue)}</span>
            </div>
          </div>
        </div>

        {/* Purchase Form */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Stake {coinSymbol}</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              Available Balance: <strong className="text-slate-900">{formatUsd(availableBalance)}</strong>
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="usdAmount" className="block text-xs font-medium uppercase tracking-wider text-slate-600">
                Staking Amount (USD)
              </label>
              <input
                id="usdAmount"
                type="number"
                step="0.01"
                min={minUsd}
                max={maxUsd}
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Limits: {formatUsd(minUsd)} – {formatUsd(maxUsd)}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Configured Price / {coinSymbol}</p>
                <p className="mt-0.5 font-semibold tabular-nums">{formatPrice(coinPrice)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Estimated Coin Quantity</p>
                <p className="mt-0.5 font-bold text-indigo-700 tabular-nums">
                  {formatCoin(calculatedCoins, coinSymbol)}
                </p>
              </div>
            </div>

            <div aria-live="polite">
              {state.error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                  {state.error}
                </div>
              )}
              {state.success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
                  {state.success}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={numericUsd <= 0 || isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Coins className="h-4 w-4" />
              Review &amp; Confirm Staking
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ModalDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title={`Confirm ${coinSymbol} Staking`}>
        <form
          action={(fd) => {
            setConfirmOpen(false);
            formAction(fd);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="usdAmount" value={usdInput} />
          <p className="text-sm text-slate-600">
            You are about to debit <strong className="tabular-nums">{formatUsd(numericUsd)}</strong> from your Available Withdrawal Balance to stake{' '}
            <strong className="tabular-nums">{formatCoin(calculatedCoins, coinSymbol)}</strong> at the administrator-configured price of{' '}
            <strong className="tabular-nums">{formatPrice(coinPrice)}</strong>.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {isPending ? 'Processing...' : 'Confirm Purchase'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Staking Records */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Staking Transaction Records</h2>
        {holdings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No staking holdings yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Original Cost</th>
                  <th className="py-2.5 pr-4">Purchase Price</th>
                  <th className="py-2.5 pr-4">Quantity</th>
                  <th className="py-2.5 pr-4">Current Value</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {holdings.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(h.created_at)}</td>
                    <td className="py-3 pr-4 tabular-nums font-medium">{formatUsd(h.usd_amount)}</td>
                    <td className="py-3 pr-4 tabular-nums text-slate-600">{formatPrice(h.purchase_price_usd)}</td>
                    <td className="py-3 pr-4 tabular-nums">{formatCoin(h.coin_quantity, coinSymbol)}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold text-indigo-700">
                      {formatUsd(Number(h.coin_quantity) * coinPrice)}
                    </td>
                    <td className="py-3">
                      <Badge tone={statusTone(h.status)}>{h.status}</Badge>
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
