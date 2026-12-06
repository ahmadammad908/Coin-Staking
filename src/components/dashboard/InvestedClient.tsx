'use client';

import React, { useActionState, useState } from 'react';
import { Lock, TrendingUp } from 'lucide-react';
import { createInvestmentAction, type UserActionResult } from '@/actions/user';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';
import { ModalDialog } from '@/components/ui/ModalDialog';

interface Plan {
  id: string;
  name: string;
  description: string;
  duration_days: number;
  daily_return_pct: number;
  min_amount: number;
  max_amount: number;
}

interface Investment {
  id: string;
  plan_name: string;
  principal_amount: number;
  daily_return_pct: number;
  duration_days: number;
  status: string;
  start_at: string;
  end_at: string;
  days_accrued: number;
  cumulative_earnings: number;
}

const initialState: UserActionResult = {};

export function InvestedClient({
  availableBalance,
  plans,
  investments,
}: {
  availableBalance: number;
  plans: Plan[];
  investments: Investment[];
}) {
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [amount, setAmount] = useState<string>('');
  const [state, formAction, isPending] = useActionState(createInvestmentAction, initialState);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Invested Amount</h1>
          <p className="text-sm text-slate-500">
            Lock principal in fixed-duration investment plans to earn daily ledger accruals.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm shadow-xs">
          <span className="text-slate-500">Available to Invest: </span>
          <strong className="tabular-nums text-emerald-700">{formatUsd(availableBalance)}</strong>
        </div>
      </div>

      <div aria-live="polite">
        {state.error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {state.error}
          </div>
        )}
        {state.success && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {state.success}
          </div>
        )}
      </div>

      {/* Available Investment Plans */}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.length === 0 ? (
          <div className="md:col-span-3 rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active investment plans are currently configured.
          </div>
        ) : (
          plans.map((plan) => (
            <div key={plan.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">{plan.name}</h2>
                  <Badge tone="indigo">{plan.duration_days} Days</Badge>
                </div>
                <p className="text-xs text-slate-500">{plan.description}</p>
                <div className="pt-2 space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Daily Return</span>
                    <span className="font-bold text-emerald-600 tabular-nums">{Number(plan.daily_return_pct)}% / day</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Limits</span>
                    <span className="tabular-nums text-slate-700">
                      {formatUsd(plan.min_amount)} – {formatUsd(plan.max_amount)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPlan(plan);
                  setAmount(String(plan.min_amount));
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <TrendingUp className="h-4 w-4" />
                Invest in Plan
              </button>
            </div>
          ))
        )}
      </div>

      {/* Investment Lock Confirmation Dialog */}
      <ModalDialog
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={selectedPlan ? `Invest in ${selectedPlan.name}` : 'Invest'}
      >
        {selectedPlan && (
          <form
            action={(fd) => {
              setSelectedPlan(null);
              formAction(fd);
            }}
            className="space-y-4"
          >
            <input type="hidden" name="planId" value={selectedPlan.id} />
            <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
              <p>
                Duration: <strong>{selectedPlan.duration_days} days</strong> &bull; Daily Return:{' '}
                <strong>{Number(selectedPlan.daily_return_pct)}%</strong>
              </p>
              <p>
                Principal is locked for the plan duration and separated from your Available Withdrawal Balance.
              </p>
            </div>

            <div>
              <label htmlFor="invest-amount" className="block text-xs font-medium uppercase text-slate-600">
                Principal Amount (USD)
              </label>
              <input
                id="invest-amount"
                name="amount"
                type="number"
                step="0.01"
                min={selectedPlan.min_amount}
                max={selectedPlan.max_amount}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Estimated Daily Earning:{' '}
                <strong>{formatUsd((Number(amount) || 0) * (Number(selectedPlan.daily_return_pct) / 100))}</strong>
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                {isPending ? 'Locking...' : 'Confirm & Lock Principal'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Active & Historical Investments Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Your Investments</h2>
        {investments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            You have no active or historical investments yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Plan</th>
                  <th className="py-2.5 pr-4">Locked Principal</th>
                  <th className="py-2.5 pr-4">Daily Rate</th>
                  <th className="py-2.5 pr-4">Daily Est.</th>
                  <th className="py-2.5 pr-4">Cumulative Earned</th>
                  <th className="py-2.5 pr-4">Progress</th>
                  <th className="py-2.5 pr-4">End Date</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {investments.map((inv) => {
                  const dailyEst = Number(inv.principal_amount) * (Number(inv.daily_return_pct) / 100);
                  const remaining = Math.max(0, inv.duration_days - inv.days_accrued);
                  return (
                    <tr key={inv.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{inv.plan_name}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold">{formatUsd(inv.principal_amount)}</td>
                      <td className="py-3 pr-4 tabular-nums">{Number(inv.daily_return_pct)}%</td>
                      <td className="py-3 pr-4 tabular-nums text-emerald-700">{formatUsd(dailyEst)}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold text-emerald-700">
                        {formatUsd(inv.cumulative_earnings)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums">
                        {inv.days_accrued}/{inv.duration_days}d ({remaining}d left)
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(inv.end_at)}</td>
                      <td className="py-3">
                        <Badge tone={statusTone(inv.status)}>
                          {inv.status === 'ACTIVE' ? 'Active / Locked' : inv.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
