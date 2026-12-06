import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatDate } from '@/lib/format';

export default async function AdminAuditLogsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: logs } = await admin
    .from('audit_logs')
    .select('*, actor:profiles!audit_logs_actor_id_fkey(email)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Immutable Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Append-only record of administrative actions, status changes, and financial adjustments.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <th className="py-2.5 pr-4">Timestamp</th>
              <th className="py-2.5 pr-4">Actor</th>
              <th className="py-2.5 pr-4">Action</th>
              <th className="py-2.5 pr-4">Target</th>
              <th className="py-2.5">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(logs ?? []).map((log) => {
              const actor = log.actor as { email?: string } | null;
              return (
                <tr key={log.id}>
                  <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">{formatDate(log.created_at)}</td>
                  <td className="py-3 pr-4 text-xs text-slate-700">{actor?.email ?? log.actor_role}</td>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-indigo-700">{log.action}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                    {log.target_type}:{String(log.target_id).slice(0, 12)}
                  </td>
                  <td className="py-3 text-xs text-slate-600">{log.reason ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
