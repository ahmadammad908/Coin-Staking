import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { savePlanAction, updateCoinPriceAction } from '@/actions/admin';
import { formatDate, formatPrice, formatUsd } from '@/lib/format';
import { Badge } from '@/components/ui/Badge';

export default async function AdminPlansPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [settingsRes, plansRes, priceHistoryRes] = await Promise.all([
    admin.from('platform_settings').select('*').eq('id', 1).single(),
    admin.from('investment_plans').select('*').order('duration_days', { ascending: true }),
    admin.from('coin_price_history').select('*').order('created_at', { ascending: false }).limit(10),
  ]);

  const settings = settingsRes.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Plans &amp; Coin Price Configuration</h1>
        <p className="text-sm text-slate-500">
          Configure administrator-set coin price, staking limits, and fixed-duration investment plans.
        </p>
      </div>

      {/* Coin Price & Staking Limits */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Platform Coin Price ({settings?.coin_symbol ?? 'AXC'})
        </h2>
        <form action={updateCoinPriceAction} className="grid gap-4 sm:grid-cols-4 items-end">
          <div>
            <label htmlFor="coinPriceUsd" className="block text-xs font-medium text-slate-600">
              Coin Price (USD)
            </label>
            <input
              id="coinPriceUsd"
              name="coinPriceUsd"
              type="number"
              step="0.000001"
              min="0.000001"
              defaultValue={Number(settings?.coin_price_usd ?? 1.25)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="stakingMinUsd" className="block text-xs font-medium text-slate-600">
              Min Staking (USD)
            </label>
            <input
              id="stakingMinUsd"
              name="stakingMinUsd"
              type="number"
              step="0.01"
              defaultValue={Number(settings?.staking_min_usd ?? 10)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="stakingMaxUsd" className="block text-xs font-medium text-slate-600">
              Max Staking (USD)
            </label>
            <input
              id="stakingMaxUsd"
              name="stakingMaxUsd"
              type="number"
              step="0.01"
              defaultValue={Number(settings?.staking_max_usd ?? 100000)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="reason" className="block text-xs font-medium text-slate-600">
              Audit Reason
            </label>
            <input
              id="reason"
              name="reason"
              type="text"
              placeholder="Price adjustment reason"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Update Coin Price &amp; Limits
            </button>
          </div>
        </form>

        <div className="pt-2 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500 mb-2">Recent Price History</p>
          <div className="flex flex-wrap gap-2">
            {(priceHistoryRes.data ?? []).map((h) => (
              <span key={h.id} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs tabular-nums">
                {formatPrice(h.price_usd)} ({formatDate(h.created_at)})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Create New Investment Plan */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Create Investment Plan</h2>
        <form action={savePlanAction} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="plan-name" className="block text-xs font-medium text-slate-600">Plan Name</label>
            <input id="plan-name" name="name" type="text" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="plan-days" className="block text-xs font-medium text-slate-600">Duration (Days)</label>
            <input id="plan-days" name="duration_days" type="number" min="1" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="plan-pct" className="block text-xs font-medium text-slate-600">Daily Return % (up to 100%)</label>
            <input id="plan-pct" name="daily_return_pct" type="number" step="0.01" min="0.01" max="100" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="plan-min" className="block text-xs font-medium text-slate-600">Min Amount (USD)</label>
            <input id="plan-min" name="min_amount" type="number" step="0.01" min="1" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="plan-max" className="block text-xs font-medium text-slate-600">Max Amount (USD)</label>
            <input id="plan-max" name="max_amount" type="number" step="0.01" min="1" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input id="plan-active" name="is_active" type="checkbox" defaultChecked className="h-4 w-4" />
            <label htmlFor="plan-active" className="text-sm text-slate-700">Active</label>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="plan-desc" className="block text-xs font-medium text-slate-600">Description</label>
            <input id="plan-desc" name="description" type="text" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-3">
            <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
              Create Plan
            </button>
          </div>
        </form>
      </div>

      {/* Existing Plans */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Configured Investment Plans</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <th className="py-2.5 pr-4">Name</th>
              <th className="py-2.5 pr-4">Duration</th>
              <th className="py-2.5 pr-4">Daily %</th>
              <th className="py-2.5 pr-4">Limits</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5">Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(plansRes.data ?? []).map((p) => (
              <tr key={p.id}>
                <td className="py-3 pr-4 font-medium">{p.name}</td>
                <td className="py-3 pr-4 tabular-nums">{p.duration_days}d</td>
                <td className="py-3 pr-4 tabular-nums">{Number(p.daily_return_pct)}%</td>
                <td className="py-3 pr-4 tabular-nums">{formatUsd(p.min_amount)} – {formatUsd(p.max_amount)}</td>
                <td className="py-3 pr-4">
                  <Badge tone={p.is_active ? 'emerald' : 'slate'}>{p.is_active ? 'ACTIVE' : 'INACTIVE'}</Badge>
                </td>
                <td className="py-3">
                  <form action={savePlanAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="name" value={p.name} />
                    <input type="hidden" name="description" value={p.description} />
                    <input type="hidden" name="duration_days" value={p.duration_days} />
                    <input type="hidden" name="daily_return_pct" value={p.daily_return_pct} />
                    <input type="hidden" name="min_amount" value={p.min_amount} />
                    <input type="hidden" name="max_amount" value={p.max_amount} />
                    {!p.is_active && <input type="hidden" name="is_active" value="on" />}
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50"
                    >
                      {p.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
