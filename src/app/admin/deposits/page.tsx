import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { approveDepositAction, rejectDepositAction } from '@/actions/admin';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function AdminDepositsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: deposits } = await admin
    .from('deposit_requests')
    .select('*, user:profiles!deposit_requests_user_id_fkey(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(100);

  const depositsWithUrls = await Promise.all(
    (deposits ?? []).map(async (d) => {
      const { data: signed } = await admin.storage
        .from('deposit-proofs')
        .createSignedUrl(d.proof_path, 300);
      return { ...d, proofUrl: signed?.signedUrl ?? null };
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manual Deposit Queue</h1>
        <p className="text-sm text-slate-500">
          Inspect proof-of-payment screenshots and approve or reject deposits. Approval atomically credits the ledger once.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <th className="py-2.5 pr-4">Date</th>
              <th className="py-2.5 pr-4">User</th>
              <th className="py-2.5 pr-4">Amount</th>
              <th className="py-2.5 pr-4">Proof</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {depositsWithUrls.map((d) => {
              const user = d.user as { full_name?: string; email?: string } | null;
              return (
                <tr key={d.id}>
                  <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(d.created_at)}</td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-slate-900">{user?.full_name}</p>
                    <p className="text-xs text-slate-500">{user?.email}</p>
                  </td>
                  <td className="py-3 pr-4 tabular-nums font-semibold">{formatUsd(d.amount)}</td>
                  <td className="py-3 pr-4">
                    {d.proofUrl ? (
                      <a
                        href={d.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-indigo-600 underline"
                      >
                        View Proof
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">Unavailable</span>
                    )}
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                  </td>
                  <td className="py-3">
                    {d.status === 'PENDING' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <form action={approveDepositAction}>
                          <input type="hidden" name="depositId" value={d.id} />
                          <button
                            type="submit"
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            Approve
                          </button>
                        </form>
                        <form action={rejectDepositAction} className="flex items-center gap-1">
                          <input type="hidden" name="depositId" value={d.id} />
                          <input
                            type="text"
                            name="reason"
                            required
                            placeholder="Rejection reason..."
                            className="w-36 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                          >
                            Reject
                          </button>
                        </form>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">{d.rejection_reason ?? 'Processed'}</span>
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
