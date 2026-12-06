import Link from 'next/link';
import { Play } from 'lucide-react';
import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { runDailyAccrualAction } from '@/actions/admin';
import { formatPrice } from '@/lib/format';

export default async function AdminOverviewPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [usersRes, pendingDepRes, pendingWdRes, activeInvRes, settingsRes] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }),
    admin.from('deposit_requests').select('id', { count: 'exact', head: true }).eq('status', 'PENDING'),
    admin.from('withdrawal_requests').select('id', { count: 'exact', head: true }).eq('status', 'PENDING'),
    admin.from('investments').select('id', { count: 'exact', head: true }).eq('status', 'ACTIVE'),
    admin.from('platform_settings').select('coin_symbol, coin_price_usd').eq('id', 1).single(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Overview</h1>
          <p className="text-sm text-slate-500">Operational queues, platform coin rate, and daily accrual control.</p>
        </div>

        <form action={runDailyAccrualAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            <Play className="h-3.5 w-3.5" />
            Run Daily Accrual Now
          </button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/users" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300">
          <p className="text-xs font-medium uppercase text-slate-500">Total Users</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{usersRes.count ?? 0}</p>
        </Link>

        <Link href="/admin/deposits" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm hover:border-amber-300">
          <p className="text-xs font-medium uppercase text-amber-800">Pending Deposits</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-amber-900">{pendingDepRes.count ?? 0}</p>
        </Link>

        <Link href="/admin/withdrawals" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 shadow-sm hover:border-rose-300">
          <p className="text-xs font-medium uppercase text-rose-800">Pending Withdrawals</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-rose-900">{pendingWdRes.count ?? 0}</p>
        </Link>

        <Link href="/admin/plans" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300">
          <p className="text-xs font-medium uppercase text-slate-500">Active Investments / Coin Price</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {activeInvRes.count ?? 0} &bull; {formatPrice(settingsRes.data?.coin_price_usd)}
          </p>
        </Link>
      </div>
    </div>
  );
}
