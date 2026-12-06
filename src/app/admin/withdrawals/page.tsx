import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { completeWithdrawalAction, rejectWithdrawalAction } from '@/actions/admin';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function AdminWithdrawalsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: withdrawals } = await admin
    .from('withdrawal_requests')
    .select('*, user:profiles!withdrawal_requests_user_id_fkey(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manual Withdrawal Queue</h1>
        <p className="text-sm text-slate-500">
          Verify destination address, send funds externally, record transfer reference, and mark Paid / Completed (or Reject to restore reserved funds).
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <th className="py-2.5 pr-4">Date</th>
              <th className="py-2.5 pr-4">User</th>
              <th className="py-2.5 pr-4">Net Payout</th>
              <th className="py-2.5 pr-4">Destination</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(withdrawals ?? []).map((w) => {
              const user = w.user as { full_name?: string; email?: string } | null;
              return (
                <tr key={w.id}>
                  <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(w.created_at)}</td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-slate-900">{user?.full_name}</p>
                    <p className="text-xs text-slate-500">{user?.email}</p>
                  </td>
                  <td className="py-3 pr-4 tabular-nums">
                    <p className="font-semibold">{formatUsd(w.net_amount)}</p>
                    <p className="text-xs text-slate-400">Gross: {formatUsd(w.amount)}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs max-w-[160px] truncate">{w.destination_address}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={statusTone(w.status)}>{w.status}</Badge>
                  </td>
                  <td className="py-3">
                    {w.status === 'PENDING' ? (
                      <div className="space-y-2">
                        <form action={completeWithdrawalAction} className="flex flex-wrap items-center gap-1.5">
                          <input type="hidden" name="withdrawalId" value={w.id} />
                          <input
                            type="text"
                            name="externalReference"
                            required
                            placeholder="External transfer ref..."
                            className="w-36 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            name="adminNotes"
                            placeholder="Notes..."
                            className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            Mark Paid
                          </button>
                        </form>
                        <form action={rejectWithdrawalAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="withdrawalId" value={w.id} />
                          <input
                            type="text"
                            name="reason"
                            required
                            placeholder="Rejection reason..."
                            className="w-36 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                          >
                            Reject
                          </button>
                        </form>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {w.external_reference ?? w.rejection_reason ?? 'Processed'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
