import { requireUser } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { getUserDashboardData } from '@/lib/queries/user';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';
import { CopyField } from '@/components/dashboard/CopyField';

export default async function CommissionsPage() {
  const { userId, profile } = await requireUser();
  const admin = createAdminClient();
  const [data, directRefsRes] = await Promise.all([
    getUserDashboardData(userId),
    admin.from('profiles').select('id').eq('sponsor_id', userId),
  ]);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const referralLink = `${siteUrl}/register?ref=${profile.referral_code}`;

  const l1Total = data.commissions
    .filter((c) => c.level === 1 && c.status === 'CREDITED')
    .reduce((s, c) => s + Number(c.commission_amount), 0);
  const l2Total = data.commissions
    .filter((c) => c.level === 2 && c.status === 'CREDITED')
    .reduce((s, c) => s + Number(c.commission_amount), 0);
  const l3Total = data.commissions
    .filter((c) => c.level === 3 && c.status === 'CREDITED')
    .reduce((s, c) => s + Number(c.commission_amount), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Team Commission</h1>
        <p className="text-sm text-slate-500">
          3-level referral network commissions credited per qualifying investment.
        </p>
      </div>

      {/* Referral Link & Code */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm grid gap-4 md:grid-cols-2">
        <CopyField label="Your Unique Referral Link" value={referralLink} />
        <CopyField label="Your Referral Code" value={profile.referral_code} />
      </div>

      {/* Level Breakdowns */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Direct Referrals (L1)</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{directRefsRes.data?.length ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">
            Level 1 ({Number(data.settings?.referral_l1_pct ?? 5)}%)
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">{formatUsd(l1Total)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">
            Level 2 ({Number(data.settings?.referral_l2_pct ?? 2.5)}%)
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">{formatUsd(l2Total)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">
            Level 3 ({Number(data.settings?.referral_l3_pct ?? 1)}%)
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">{formatUsd(l3Total)}</p>
        </div>
      </div>

      {/* Commission History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Commission History</h2>
        {data.commissions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No referral commissions earned yet. Share your referral link to build your team.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Referred User</th>
                  <th className="py-2.5 pr-4">Level</th>
                  <th className="py-2.5 pr-4">Rate</th>
                  <th className="py-2.5 pr-4">Base Amount</th>
                  <th className="py-2.5 pr-4">Commission</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.commissions.map((c) => {
                  const src = c.source_user as { full_name?: string; email?: string } | null;
                  return (
                    <tr key={c.id}>
                      <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(c.created_at)}</td>
                      <td className="py-3 pr-4 font-medium text-slate-900">{src?.full_name ?? 'Member'}</td>
                      <td className="py-3 pr-4">Level {c.level}</td>
                      <td className="py-3 pr-4 tabular-nums">{Number(c.rate_pct)}%</td>
                      <td className="py-3 pr-4 tabular-nums">{formatUsd(c.base_amount)}</td>
                      <td className="py-3 pr-4 tabular-nums font-semibold text-emerald-700">
                        {formatUsd(c.commission_amount)}
                      </td>
                      <td className="py-3">
                        <Badge tone={statusTone(c.status)}>{c.status}</Badge>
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
