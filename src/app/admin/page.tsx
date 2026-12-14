import Link from 'next/link';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Coins,
  Play,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { runDailyAccrualAction } from '@/actions/admin';
import { formatDate, formatPrice, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function AdminOverviewPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [
    usersRes,
    pendingDepRes,
    pendingWdRes,
    activeInvRes,
    settingsRes,
    recentDepositsRes,
    recentWithdrawalsRes,
    recentLogsRes,
  ] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }),
    admin.from('deposit_requests').select('id', { count: 'exact', head: true }).eq('status', 'PENDING'),
    admin.from('withdrawal_requests').select('id', { count: 'exact', head: true }).eq('status', 'PENDING'),
    admin.from('investments').select('id', { count: 'exact', head: true }).eq('status', 'ACTIVE'),
    admin.from('platform_settings').select('coin_symbol, coin_price_usd').eq('id', 1).single(),
    admin
      .from('deposit_requests')
      .select('id, amount, network_label, status, created_at, user:profiles!deposit_requests_user_id_fkey(full_name, email)')
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
      .limit(5),
    admin
      .from('withdrawal_requests')
      .select('id, amount, destination_address, status, created_at, user:profiles!withdrawal_requests_user_id_fkey(full_name, email)')
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
      .limit(5),
    admin
      .from('audit_logs')
      .select('id, actor_role, action, target_type, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const pendingDepositsCount = pendingDepRes.count ?? 0;
  const pendingWithdrawalsCount = pendingWdRes.count ?? 0;
  const coinSymbol = settingsRes.data?.coin_symbol ?? 'AXC';
  const coinPrice = settingsRes.data?.coin_price_usd ?? 1.25;

  return (
    <div className="space-y-6">
      {/* Dark Command Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 sm:p-7 text-white shadow-md">
        <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-300" />
              <span>1 {coinSymbol} = {formatPrice(coinPrice)}</span>
              <span className="text-indigo-400/60">&bull;</span>
              <span>Admin Rate Active</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Admin Overview</h1>
            <p className="text-sm text-slate-300">
              Monitor operational queues, manage user ledgers, and trigger daily plan accruals.
            </p>
          </div>

          <form action={runDailyAccrualAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-400"
            >
              <Play className="h-4 w-4" />
              Run Daily Accrual Now
            </button>
          </form>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/users"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Users</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">{usersRes.count ?? 0}</p>
          <p className="mt-2 text-xs font-medium text-indigo-600">Manage accounts &rarr;</p>
        </Link>

        <Link
          href="/admin/deposits"
          className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">Pending Deposits</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <ArrowDownCircle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-amber-950">{pendingDepositsCount}</p>
          <p className="mt-2 text-xs font-medium text-amber-800">
            {pendingDepositsCount > 0 ? 'Requires verification →' : 'All caught up'}
          </p>
        </Link>

        <Link
          href="/admin/withdrawals"
          className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 to-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-800">Pending Withdrawals</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
              <ArrowUpCircle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold tabular-nums text-rose-950">{pendingWithdrawalsCount}</p>
          <p className="mt-2 text-xs font-medium text-rose-800">
            {pendingWithdrawalsCount > 0 ? 'Process payouts →' : 'Queue is clear'}
          </p>
        </Link>

        <Link
          href="/admin/plans"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Plans / Rate</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Coins className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {activeInvRes.count ?? 0} &bull; {formatPrice(coinPrice)}
          </p>
          <p className="mt-2 text-xs font-medium text-indigo-600">Configure plans &amp; price &rarr;</p>
        </Link>
      </div>

      {/* Actionable Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Pending Deposit Queue</h2>
            <Link href="/admin/deposits" className="text-xs font-semibold text-indigo-600 hover:underline">
              Open queue &rarr;
            </Link>
          </div>
          {(recentDepositsRes.data ?? []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              No pending deposits waiting for approval.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(recentDepositsRes.data ?? []).map((dep) => {
                const usr = dep.user as { full_name?: string; email?: string } | null;
                return (
                  <div key={dep.id} className="flex items-center justify-between py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {usr?.full_name ?? usr?.email ?? 'Member'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {dep.network_label} &bull; {formatDate(dep.created_at)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-slate-900">{formatUsd(dep.amount)}</p>
                      <Badge tone={statusTone(dep.status)}>{dep.status}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Pending Withdrawal Queue</h2>
            <Link href="/admin/withdrawals" className="text-xs font-semibold text-indigo-600 hover:underline">
              Open queue &rarr;
            </Link>
          </div>
          {(recentWithdrawalsRes.data ?? []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              No pending withdrawals waiting for payout.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(recentWithdrawalsRes.data ?? []).map((wd) => {
                const usr = wd.user as { full_name?: string; email?: string } | null;
                return (
                  <div key={wd.id} className="flex items-center justify-between py-3">
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {usr?.full_name ?? usr?.email ?? 'Member'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        To: {wd.destination_address} &bull; {formatDate(wd.created_at)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold tabular-nums text-slate-900">{formatUsd(wd.amount)}</p>
                      <Badge tone={statusTone(wd.status)}>{wd.status}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Audit Logs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">Recent Audit Activity</h2>
          </div>
          <Link href="/admin/audit-logs" className="text-xs font-semibold text-indigo-600 hover:underline">
            All logs &rarr;
          </Link>
        </div>
        {(recentLogsRes.data ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">No audit log entries yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-sm">
            {(recentLogsRes.data ?? []).map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-semibold text-slate-900">{log.action}</span>
                  <span className="text-slate-500"> &bull; {log.reason || log.target_type}</span>
                </div>
                <span className="text-xs text-slate-400">{formatDate(log.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
