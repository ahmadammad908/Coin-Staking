import Link from 'next/link';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Coins,
  Lock,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { formatCoin, formatDate, formatPrice, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function DashboardHomePage() {
  const { userId, profile, isReturningUser } = await requireUser();
  const data = await getUserDashboardData(userId);
  const symbol = data.settings?.coin_symbol ?? 'AXC';

  const totalPortfolio =
    data.balances.available +
    data.balances.lockedInvestment +
    data.balances.pendingWithdrawal +
    data.totals.currentStakingValue;

  const invPct =
    data.totals.combinedEarningsTotal > 0
      ? Math.round((data.totals.investmentEarningsTotal / data.totals.combinedEarningsTotal) * 100)
      : 0;
  const refPct = data.totals.combinedEarningsTotal > 0 ? 100 - invPct : 0;

  const activePlansCount = data.investments.filter((i) => i.status === 'ACTIVE').length;

  const allocationItems = [
    { label: 'Available Withdrawal Balance', value: data.balances.available, color: 'bg-emerald-500' },
    { label: 'Locked Investment Principal', value: data.balances.lockedInvestment, color: 'bg-amber-500' },
    { label: 'Current Staking Valuation', value: data.totals.currentStakingValue, color: 'bg-indigo-500' },
    { label: 'Pending Withdrawal Reserve', value: data.balances.pendingWithdrawal, color: 'bg-slate-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-6 sm:p-7 text-white shadow-md">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300 sm:text-xs">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Double-Entry Ledger Active</span>
              </span>
              <span
                className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-medium sm:text-xs ${
                  profile.kyc_status === 'VERIFIED'
                    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                    : profile.kyc_status === 'PENDING'
                    ? 'border-amber-400/30 bg-amber-500/10 text-amber-300'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                KYC: {profile.kyc_status}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isReturningUser ? 'Welcome back' : 'Welcome'}, {profile.full_name}
            </h1>
            <p className="text-sm text-slate-300">
              Estimated Total Portfolio:{' '}
              <span className="font-bold text-white tabular-nums">{formatUsd(totalPortfolio)}</span>
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:items-center sm:gap-3">
            <Link
              href="/deposit"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400"
            >
              <ArrowDownCircle className="h-4 w-4 shrink-0" />
              Quick Deposit
            </Link>
            <Link
              href="/withdraw"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              <ArrowUpCircle className="h-4 w-4 shrink-0" />
              Quick Withdraw
            </Link>
          </div>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 p-4 text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="flex min-h-8 min-w-0 items-center text-[10px] font-semibold uppercase leading-4 tracking-wide text-emerald-100 sm:text-xs sm:tracking-wider">
              Available Balance
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 sm:h-8 sm:w-8">
              <Wallet className="h-4 w-4 text-white" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums sm:text-3xl">{formatUsd(data.balances.available)}</p>
          <p className="mt-2 text-xs text-emerald-100/90">
            Withdrawable funds &bull; Reserve: {formatUsd(data.balances.pendingWithdrawal)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="flex min-h-8 min-w-0 items-center text-[10px] font-semibold uppercase leading-4 tracking-wide text-slate-500 sm:text-xs sm:tracking-wider">
              Total Staking Value
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 sm:h-8 sm:w-8">
              <Coins className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
            {formatUsd(data.totals.currentStakingValue)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {formatCoin(data.totals.totalStakingCoins, symbol)} @ {formatPrice(data.coinPrice)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="flex min-h-8 min-w-0 items-center text-[10px] font-semibold uppercase leading-4 tracking-wide text-slate-500 sm:text-xs sm:tracking-wider">
              Invested Principal
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-100 sm:h-8 sm:w-8">
              <Lock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
            {formatUsd(data.balances.lockedInvestment)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Locked across {activePlansCount} active plan{activePlansCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="flex min-h-8 min-w-0 items-center text-[10px] font-semibold uppercase leading-4 tracking-wide text-slate-500 sm:text-xs sm:tracking-wider">
              Combined Earnings
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 sm:h-8 sm:w-8">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
            {formatUsd(data.totals.combinedEarningsTotal)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Plans: {formatUsd(data.totals.investmentEarningsTotal)} &bull; Ref:{' '}
            {formatUsd(data.totals.referralEarningsTotal)}
          </p>
        </div>
      </div>

      {/* Earnings Overview & Ledger Allocation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Earnings Overview</h2>
              <p className="text-xs text-slate-500">Yield vs referral network split</p>
            </div>
            <Link href="/summary" className="shrink-0 text-xs font-semibold text-emerald-700 hover:underline">
              Full Summary &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-4">
            <div className="rounded-xl bg-emerald-50/70 p-4 border border-emerald-100">
              <p className="text-xs font-medium text-emerald-800">Investment Plan Earnings</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-950 sm:text-xl">
                {formatUsd(data.totals.investmentEarningsTotal)}
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50/70 p-4 border border-indigo-100">
              <p className="text-xs font-medium text-indigo-800">Referral Commissions</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-indigo-950 sm:text-xl">
                {formatUsd(data.totals.referralEarningsTotal)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Investment Yield ({invPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Team Commission ({refPct}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 flex">
              <div className="bg-emerald-500 transition-all" style={{ width: `${invPct}%` }} />
              <div className="bg-indigo-500 transition-all" style={{ width: `${refPct}%` }} />
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Ledger Allocation</h2>
              <p className="text-xs text-slate-500">Distribution across internal accounts</p>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
              Total: {formatUsd(totalPortfolio)}
            </span>
          </div>
          <div className="space-y-3.5 text-sm">
            {allocationItems.map((item) => {
              const pct = totalPortfolio > 0 ? Math.round((item.value / totalPortfolio) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <span className="inline-flex min-w-0 items-center gap-2 text-slate-600">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.color}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900">
                      {formatUsd(item.value)}{' '}
                      <span className="text-xs font-normal text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${item.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Deposits &amp; Withdrawals</h2>
            <p className="text-xs text-slate-500">Latest funding requests on your account</p>
          </div>
          <Link href="/transactions" className="shrink-0 text-xs font-semibold text-emerald-700 hover:underline">
            View all transactions &rarr;
          </Link>
        </div>
        {data.deposits.length === 0 && data.withdrawals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No deposit or withdrawal activity yet. Use Quick Deposit to fund your account.
          </div>
        ) : (
          <>
            {/* Mobile card list */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {[
                ...data.deposits.slice(0, 3).map((d) => ({
                  id: d.id,
                  type: 'Deposit' as const,
                  amount: d.amount,
                  status: d.status,
                  created_at: d.created_at,
                })),
                ...data.withdrawals.slice(0, 3).map((w) => ({
                  id: w.id,
                  type: 'Withdrawal' as const,
                  amount: w.amount,
                  status: w.status,
                  created_at: w.created_at,
                })),
              ]
                .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                .slice(0, 5)
                .map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {row.type === 'Deposit' ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                          <ArrowDownCircle className="h-4 w-4" />
                        </span>
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                          <ArrowUpCircle className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{row.type}</p>
                        <p className="text-xs text-slate-500">{formatDate(row.created_at)}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right space-y-1">
                      <p className="text-sm font-bold tabular-nums text-slate-900">{formatUsd(row.amount)}</p>
                      <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                    </div>
                  </div>
                ))}
            </div>

            {/* Desktop table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                    <th className="py-2.5 pr-4 whitespace-nowrap">Type</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Amount</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Status</th>
                    <th className="py-2.5 whitespace-nowrap">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ...data.deposits.slice(0, 3).map((d) => ({
                      id: d.id,
                      type: 'Deposit' as const,
                      amount: d.amount,
                      status: d.status,
                      created_at: d.created_at,
                    })),
                    ...data.withdrawals.slice(0, 3).map((w) => ({
                      id: w.id,
                      type: 'Withdrawal' as const,
                      amount: w.amount,
                      status: w.status,
                      created_at: w.created_at,
                    })),
                  ]
                    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                    .slice(0, 5)
                    .map((row) => (
                      <tr key={row.id} className="transition hover:bg-slate-50/80">
                        <td className="py-3 pr-4 font-medium text-slate-900 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            {row.type === 'Deposit' ? (
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                <ArrowDownCircle className="h-4 w-4" />
                              </span>
                            ) : (
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                                <ArrowUpCircle className="h-4 w-4" />
                              </span>
                            )}
                            {row.type}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatUsd(row.amount)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                        </td>
                        <td className="py-3 text-xs text-slate-500 whitespace-nowrap">{formatDate(row.created_at)}</td>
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
