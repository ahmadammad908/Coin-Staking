import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { formatCoin, formatPrice, formatUsd } from '@/lib/format';
import { Badge } from '@/components/ui/Badge';

export default async function AccountSummaryPage() {
  const { userId } = await requireUser();
  const data = await getUserDashboardData(userId);
  const symbol = data.settings?.coin_symbol ?? 'AXC';
  const allReconciled = data.reconciliationRows.every((r) => r.is_reconciled);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account Summary</h1>
          <p className="text-sm text-slate-500">
            Consolidated financial position reconciled directly against your internal ledger.
          </p>
        </div>
        <Badge tone={allReconciled ? 'emerald' : 'rose'}>
          {allReconciled ? (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" /> Ledger Reconciled
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" /> Discrepancy Detected
            </span>
          )}
        </Badge>
      </div>

      {/* Consolidated Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Deposit (Approved)</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {formatUsd(data.totals.totalApprovedDeposits)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Staking Amount</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-indigo-700">
            {formatUsd(data.totals.currentStakingValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Original Cost: {formatUsd(data.totals.totalStakingOriginalCost)} ({formatCoin(data.totals.totalStakingCoins, symbol)} @ {formatPrice(data.coinPrice)})
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Invested Amount (Active / Locked)</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-amber-700">
            {formatUsd(data.balances.lockedInvestment)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Non-withdrawable locked principal</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Earnings</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
            {formatUsd(data.totals.combinedEarningsTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Investments: {formatUsd(data.totals.investmentEarningsTotal)} &bull; Referrals: {formatUsd(data.totals.referralEarningsTotal)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Withdrawal (Completed / Paid)</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {formatUsd(data.totals.totalPaidWithdrawals)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Pending Reserve: {formatUsd(data.balances.pendingWithdrawal)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-emerald-800">Available Withdrawal Balance</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-900">
            {formatUsd(data.balances.available)}
          </p>
          <p className="mt-1 text-xs text-emerald-700">Ready for withdrawal or new allocation</p>
        </div>
      </div>

      {/* Ledger Reconciliation Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Internal Ledger Reconciliation</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                <th className="py-2.5 pr-4">Ledger Account</th>
                <th className="py-2.5 pr-4">Cached Balance</th>
                <th className="py-2.5 pr-4">Journal Sum</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.reconciliationRows.map((row) => (
                <tr key={row.account_type}>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-700">{row.account_type}</td>
                  <td className="py-3 pr-4 tabular-nums">{formatUsd(row.cached_balance)}</td>
                  <td className="py-3 pr-4 tabular-nums">{formatUsd(row.computed_balance)}</td>
                  <td className="py-3">
                    <Badge tone={row.is_reconciled ? 'emerald' : 'rose'}>
                      {row.is_reconciled ? 'MATCHED' : 'MISMATCH'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
