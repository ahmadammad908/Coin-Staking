import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { toggleUserStatusAction } from '@/actions/admin';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin();
  const { q } = await searchParams;
  const admin = createAdminClient();

  let query = admin
    .from('profiles')
    .select('*, ledger_accounts(account_type, balance)')
    .order('created_at', { ascending: false })
    .limit(100);

  if (q && q.trim()) {
    query = query.or(`email.ilike.%${q.trim()}%,full_name.ilike.%${q.trim()}%,referral_code.ilike.%${q.trim()}%`);
  }

  const { data: users } = await query;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User &amp; Account Management</h1>
          <p className="text-sm text-slate-500">Inspect user balances, referral codes, and account status.</p>
        </div>

        <search>
          <form method="GET" className="flex gap-2">
            <input
              type="search"
              name="q"
              defaultValue={q ?? ''}
              placeholder="Search name, email, code..."
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
              Search
            </button>
          </form>
        </search>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <th className="py-2.5 pr-4">User</th>
              <th className="py-2.5 pr-4">Role</th>
              <th className="py-2.5 pr-4">Ref Code</th>
              <th className="py-2.5 pr-4">Available</th>
              <th className="py-2.5 pr-4">Locked Inv.</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 pr-4">Joined</th>
              <th className="py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(users ?? []).map((u) => {
              const accounts = (u.ledger_accounts ?? []) as Array<{ account_type: string; balance: number }>;
              const avail = accounts.find((a) => a.account_type === 'USER_AVAILABLE')?.balance ?? 0;
              const locked = accounts.find((a) => a.account_type === 'USER_LOCKED_INVESTMENT')?.balance ?? 0;
              const isSuspended = u.status === 'SUSPENDED';

              return (
                <tr key={u.id}>
                  <td className="py-3 pr-4">
                    <Link href={`/admin/users/${u.id}`} className="font-medium text-indigo-600 hover:underline">
                      {u.full_name}
                    </Link>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 pr-4 text-xs font-semibold">{u.role}</td>
                  <td className="py-3 pr-4 font-mono text-xs">{u.referral_code}</td>
                  <td className="py-3 pr-4 tabular-nums font-medium">{formatUsd(avail)}</td>
                  <td className="py-3 pr-4 tabular-nums">{formatUsd(locked)}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={statusTone(u.status)}>{u.status}</Badge>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(u.created_at)}</td>
                  <td className="py-3">
                    {u.role !== 'ADMIN' && (
                      <form action={toggleUserStatusAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="targetId" value={u.id} />
                        <input type="hidden" name="nextStatus" value={isSuspended ? 'ACTIVE' : 'SUSPENDED'} />
                        <input
                          type="text"
                          name="reason"
                          placeholder="Reason..."
                          className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                        <button
                          type="submit"
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold text-white ${
                            isSuspended ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                          }`}
                        >
                          {isSuspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      </form>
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
