import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { getUserDashboardData } from '@/lib/queries/user';
import {
  reverseInvestmentAction,
  toggleUserStatusAction,
  updateKycStatusAction,
} from '@/actions/admin';
import { formatCoin, formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const admin = createAdminClient();

  const { data: user } = await admin
    .from('profiles')
    .select('*, sponsor:profiles!profiles_sponsor_id_fkey(id, full_name, email, referral_code)')
    .eq('id', id)
    .maybeSingle();

  if (!user) {
    notFound();
  }

  const data = await getUserDashboardData(id);
  const symbol = data.settings?.coin_symbol ?? 'AXC';
  const sponsor = user.sponsor as { id: string; full_name: string; email: string; referral_code: string } | null;
  const isSuspended = user.status === 'SUSPENDED';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/users" className="text-xs font-medium text-indigo-600 hover:underline">
            &larr; Back to Users
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{user.full_name}</h1>
          <p className="text-sm text-slate-500">
            {user.email} &bull; Ref Code: <code className="font-mono">{user.referral_code}</code> &bull; Joined {formatDate(user.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone(user.status)}>{user.status}</Badge>
          <Badge tone={statusTone(user.kyc_status)}>KYC: {user.kyc_status}</Badge>
        </div>
      </div>

      {/* Admin Controls: Account Status & KYC */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Account Access &amp; Sponsor</h2>
          <p className="text-xs text-slate-600">
            Sponsor:{' '}
            {sponsor ? (
              <Link href={`/admin/users/${sponsor.id}`} className="text-indigo-600 underline">
                {sponsor.full_name} ({sponsor.referral_code})
              </Link>
            ) : (
              'None (Direct Sign-up)'
            )}
          </p>
          <p className="text-xs text-slate-600">
            Payout Address: <code className="font-mono">{user.withdrawal_address ?? 'Not bound'}</code>
          </p>
          {user.role !== 'ADMIN' && (
            <form action={toggleUserStatusAction} className="flex flex-wrap items-center gap-2 pt-1">
              <input type="hidden" name="targetId" value={user.id} />
              <input type="hidden" name="nextStatus" value={isSuspended ? 'ACTIVE' : 'SUSPENDED'} />
              <input
                type="text"
                name="reason"
                required
                placeholder="Reason for status change..."
                className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                  isSuspended ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {isSuspended ? 'Reactivate Account' : 'Suspend Account'}
              </button>
            </form>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">KYC Verification Status</h2>
          <form action={updateKycStatusAction} className="flex items-center gap-2">
            <input type="hidden" name="targetId" value={user.id} />
            <select
              name="kycStatus"
              defaultValue={user.kyc_status}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="PENDING">PENDING</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Update KYC
            </button>
          </form>
        </div>
      </div>

      {/* Ledger Balances */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Available Withdrawal</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(data.balances.available)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Locked Investment</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(data.balances.lockedInvestment)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Staking Value</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(data.totals.currentStakingValue)}</p>
          <p className="text-xs text-slate-400">{formatCoin(data.totals.totalStakingCoins, symbol)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Earnings</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(data.totals.combinedEarningsTotal)}</p>
        </div>
      </div>

      {/* Investments with Reversal Control */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Investments</h2>
        {data.investments.length === 0 ? (
          <p className="text-xs text-slate-500">No investments.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 uppercase text-slate-400">
                <th className="py-2 pr-4">Plan</th>
                <th className="py-2 pr-4">Principal</th>
                <th className="py-2 pr-4">Earned</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Admin Reversal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.investments.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2.5 pr-4 font-medium">{inv.plan_name}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{formatUsd(inv.principal_amount)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{formatUsd(inv.cumulative_earnings)}</td>
                  <td className="py-2.5 pr-4"><Badge tone={statusTone(inv.status)}>{inv.status}</Badge></td>
                  <td className="py-2.5">
                    {inv.status === 'ACTIVE' && (
                      <form action={reverseInvestmentAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="investmentId" value={inv.id} />
                        <input
                          type="text"
                          name="reason"
                          required
                          placeholder="Reversal reason..."
                          className="w-36 rounded border border-slate-200 px-2 py-1"
                        />
                        <button
                          type="submit"
                          className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-500"
                        >
                          Reverse
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Staking, Deposits, Withdrawals & Commissions Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Deposits ({data.deposits.length})</h2>
          <div className="space-y-2 text-xs">
            {data.deposits.slice(0, 10).map((d) => (
              <div key={d.id} className="flex justify-between border-b border-slate-50 pb-1.5">
                <span>{formatDate(d.created_at)}</span>
                <span className="font-semibold tabular-nums">{formatUsd(d.amount)}</span>
                <Badge tone={statusTone(d.status)}>{d.status}</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Withdrawals ({data.withdrawals.length})</h2>
          <div className="space-y-2 text-xs">
            {data.withdrawals.slice(0, 10).map((w) => (
              <div key={w.id} className="flex justify-between border-b border-slate-50 pb-1.5">
                <span>{formatDate(w.created_at)}</span>
                <span className="font-semibold tabular-nums">{formatUsd(w.amount)}</span>
                <Badge tone={statusTone(w.status)}>{w.status}</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
