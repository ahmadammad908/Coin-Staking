import Link from 'next/link';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Coins,
  Lock,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { formatCoin, formatDate, formatPrice, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function DashboardHomePage() {
  const { userId, profile } = await requireUser();
  const data = await getUserDashboardData(userId);
  const symbol = data.settings?.coin_symbol ?? 'AXC';

  const totalPortfolio =
    data.balances.available +
    data.balances.lockedInvestment +
    data.balances.pendingWithdrawal +
    data.totals.currentStakingValue;

  const invPct = data.totals.combinedEarningsTotal > 0
    ? Math.round((data.totals.investmentEarningsTotal / data.totals.combinedEarningsTotal) * 100)
    : 0;
  const refPct = data.totals.combinedEarningsTotal > 0 ? 100 - invPct : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {profile.full_name}
          </h1>
          <p className="text-sm text-slate-500">
            Real-time balances derived from your internal double-entry ledger.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/deposit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
          >
            <ArrowDownCircle className="h-4 w-4" />
            Quick Deposit
          </Link>
          <Link
            href="/withdraw"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <ArrowUpCircle className="h-4 w-4" />
            Quick Withdraw
          </Link>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-emerald-700 p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-emerald-100">
              Available Withdrawal Balance
            </span>
            <Wallet className="h-4 w-4 text-emerald-100" />
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums">{formatUsd(data.balances.available)}</p>
          <p className="mt-2 text-xs text-emerald-100">
            Withdrawable funds only. Excludes locked principal &amp; pending reserves ({formatUsd(data.balances.pendingWithdrawal)}).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Staking Value
            </span>
            <Coins className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {formatUsd(data.totals.currentStakingValue)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {formatCoin(data.totals.totalStakingCoins, symbol)} @ {formatPrice(data.coinPrice)} (admin price)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Invested Amount
            </span>
            <Lock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {formatUsd(data.balances.lockedInvestment)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Non-withdrawable locked principal across {data.investments.filter((i) => i.status === 'ACTIVE').length} active plan(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Combined Earnings
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {formatUsd(data.totals.combinedEarningsTotal)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Plans: {formatUsd(data.totals.investmentEarningsTotal)} &bull; Referrals: {formatUsd(data.totals.referralEarningsTotal)}
          </p>
        </div>
      </div>

      {/* Earnings Overview & Portfolio Allocation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Earnings Overview</h2>
            <Link href="/summary" className="text-xs font-medium text-emerald-700 hover:underline">
              Full Summary &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
              <p className="text-xs text-slate-500">Investment Plan Earnings</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                {formatUsd(data.totals.investmentEarningsTotal)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
              <p className="text-xs text-slate-500">Referral Commissions</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                {formatUsd(data.totals.referralEarningsTotal)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Investment Yield ({invPct}%)</span>
              <span>Team Commission ({refPct}%)</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 flex">
              <div className="bg-emerald-500 transition-all" style={{ width: `${invPct}%` }} />
              <div className="bg-indigo-500 transition-all" style={{ width: `${refPct}%` }} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Ledger Allocation</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              Total: {formatUsd(totalPortfolio)}
            </span>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Available Withdrawal Balance</span>
              <span className="font-semibold tabular-nums">{formatUsd(data.balances.available)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Locked Investment Principal</span>
              <span className="font-semibold tabular-nums">{formatUsd(data.balances.lockedInvestment)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Current Staking Valuation</span>
              <span className="font-semibold tabular-nums">{formatUsd(data.totals.currentStakingValue)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Pending Withdrawal Reserve</span>
              <span className="font-semibold tabular-nums">{formatUsd(data.balances.pendingWithdrawal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Deposits &amp; Withdrawals</h2>
          <Link href="/transactions" className="text-xs font-medium text-emerald-700 hover:underline">
            View all transactions &rarr;
          </Link>
        </div>
        {data.deposits.length === 0 && data.withdrawals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No deposit or withdrawal activity yet. Use Quick Deposit to fund your account.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ...data.deposits.slice(0, 3).map((d) => ({
                    id: d.id,
                    type: 'Deposit',
                    amount: d.amount,
                    status: d.status,
                    created_at: d.created_at,
                  })),
                  ...data.withdrawals.slice(0, 3).map((w) => ({
                    id: w.id,
                    type: 'Withdrawal',
                    amount: w.amount,
                    status: w.status,
                    created_at: w.created_at,
                  })),
                ]
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .slice(0, 5)
                  .map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{row.type}</td>
                      <td className="py-3 pr-4 tabular-nums">{formatUsd(row.amount)}</td>
                      <td className="py-3 pr-4">
                        <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                      </td>
                      <td className="py-3 text-xs text-slate-500">{formatDate(row.created_at)}</td>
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
