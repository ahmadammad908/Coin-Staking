import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { updatePlatformSettingsAction } from '@/actions/admin';

export default async function AdminSettingsPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const { data: s } = await admin.from('platform_settings').select('*').eq('id', 1).single();
  const rules = (s?.business_rules ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Settings &amp; Business Rules</h1>
        <p className="text-sm text-slate-500">
          Configure referral percentages, deposit address, withdrawal fees/limits, maintenance notices, and all 11 extensible business rules.
        </p>
      </div>

      <form action={updatePlatformSettingsAction} className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm grid gap-4 sm:grid-cols-2">
          <h2 className="sm:col-span-2 text-base font-semibold text-slate-900">General, Deposit &amp; Withdrawal</h2>

          <div>
            <label htmlFor="platform_name" className="block text-xs font-medium text-slate-600">Platform Name</label>
            <input id="platform_name" name="platform_name" defaultValue={s?.platform_name} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="deposit_network_label" className="block text-xs font-medium text-slate-600">Deposit Channel Label</label>
            <input id="deposit_network_label" name="deposit_network_label" defaultValue={s?.deposit_network_label} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="company_deposit_address" className="block text-xs font-medium text-slate-600">Company Deposit Address</label>
            <input id="company_deposit_address" name="company_deposit_address" defaultValue={s?.company_deposit_address} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>

          <div>
            <label htmlFor="deposit_min_usd" className="block text-xs font-medium text-slate-600">Min Deposit (USD)</label>
            <input id="deposit_min_usd" name="deposit_min_usd" type="number" step="0.01" defaultValue={Number(s?.deposit_min_usd)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="deposit_max_usd" className="block text-xs font-medium text-slate-600">Max Deposit (USD)</label>
            <input id="deposit_max_usd" name="deposit_max_usd" type="number" step="0.01" defaultValue={Number(s?.deposit_max_usd)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="withdrawal_min_usd" className="block text-xs font-medium text-slate-600">Min Withdrawal (USD)</label>
            <input id="withdrawal_min_usd" name="withdrawal_min_usd" type="number" step="0.01" defaultValue={Number(s?.withdrawal_min_usd)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="withdrawal_max_usd" className="block text-xs font-medium text-slate-600">Max Withdrawal (USD)</label>
            <input id="withdrawal_max_usd" name="withdrawal_max_usd" type="number" step="0.01" defaultValue={Number(s?.withdrawal_max_usd)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="withdrawal_fee_pct" className="block text-xs font-medium text-slate-600">Withdrawal Fee (%)</label>
            <input id="withdrawal_fee_pct" name="withdrawal_fee_pct" type="number" step="0.01" defaultValue={Number(s?.withdrawal_fee_pct)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm grid gap-4 sm:grid-cols-3">
          <h2 className="sm:col-span-3 text-base font-semibold text-slate-900">3-Level Referral Commission Rates (%)</h2>
          <div>
            <label htmlFor="referral_l1_pct" className="block text-xs font-medium text-slate-600">Level 1 (%)</label>
            <input id="referral_l1_pct" name="referral_l1_pct" type="number" step="0.01" defaultValue={Number(s?.referral_l1_pct)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="referral_l2_pct" className="block text-xs font-medium text-slate-600">Level 2 (%)</label>
            <input id="referral_l2_pct" name="referral_l2_pct" type="number" step="0.01" defaultValue={Number(s?.referral_l2_pct)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="referral_l3_pct" className="block text-xs font-medium text-slate-600">Level 3 (%)</label>
            <input id="referral_l3_pct" name="referral_l3_pct" type="number" step="0.01" defaultValue={Number(s?.referral_l3_pct)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm grid gap-4 sm:grid-cols-2">
          <h2 className="sm:col-span-2 text-base font-semibold text-slate-900">Configurable Business Rules (1–11)</h2>

          <div>
            <label htmlFor="maturity_principal_action" className="block text-xs font-medium text-slate-600">1. Principal at Maturity</label>
            <select id="maturity_principal_action" name="maturity_principal_action" defaultValue={String(rules.maturity_principal_action ?? 'AUTO_RELEASE')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="AUTO_RELEASE">Auto-Release to Available Balance</option>
              <option value="AUTO_RENEW">Auto-Renew</option>
              <option value="MANUAL_CLAIM">Manual Claim Required</option>
            </select>
          </div>

          <div>
            <label htmlFor="daily_return_basis" className="block text-xs font-medium text-slate-600">2. Daily Return Basis</label>
            <select id="daily_return_basis" name="daily_return_basis" defaultValue={String(rules.daily_return_basis ?? 'CALENDAR_DAYS')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="CALENDAR_DAYS">Calendar Days</option>
              <option value="HOURS_24">Rolling 24h Periods</option>
            </select>
          </div>

          <div>
            <label htmlFor="daily_accrual_time_utc" className="block text-xs font-medium text-slate-600">3. Daily Accrual Time (UTC)</label>
            <input id="daily_accrual_time_utc" name="daily_accrual_time_utc" defaultValue={String(rules.daily_accrual_time_utc ?? '00:00')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="early_exit_penalty_pct" className="block text-xs font-medium text-slate-600">4. Early Exit Penalty (%)</label>
            <input id="early_exit_penalty_pct" name="early_exit_penalty_pct" type="number" step="0.1" defaultValue={Number(rules.early_exit_penalty_pct ?? 10)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="referral_commission_base" className="block text-xs font-medium text-slate-600">7. Referral Commission Base</label>
            <select id="referral_commission_base" name="referral_commission_base" defaultValue={String(rules.referral_commission_base ?? 'GROSS_AMOUNT')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="GROSS_AMOUNT">Full Approved Amount</option>
              <option value="NET_AFTER_FEES">Net After Fees</option>
            </select>
          </div>

          <div>
            <label htmlFor="referral_commission_timing" className="block text-xs font-medium text-slate-600">8. Referral Commission Timing</label>
            <select id="referral_commission_timing" name="referral_commission_timing" defaultValue={String(rules.referral_commission_timing ?? 'IMMEDIATE_ON_APPROVAL')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="IMMEDIATE_ON_APPROVAL">Immediate on Investment Approval</option>
              <option value="HOLDING_WINDOW">After Verification Window</option>
            </select>
          </div>

          <div className="sm:col-span-2 grid gap-2 sm:grid-cols-3 pt-2 text-xs text-slate-700">
            <label className="flex items-center gap-2"><input type="checkbox" name="include_weekends" defaultChecked={Boolean(rules.include_weekends ?? true)} /> Include Weekends</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="early_exit_allowed" defaultChecked={Boolean(rules.early_exit_allowed)} /> Allow Early Exit</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="staking_allow_redemption" defaultChecked={Boolean(rules.staking_allow_redemption)} /> Allow Staking Redemption</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="coin_price_affects_existing" defaultChecked={Boolean(rules.coin_price_affects_existing ?? true)} /> Price Updates Affect Holdings</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="withdrawal_address_allow_update" defaultChecked={Boolean(rules.withdrawal_address_allow_update ?? true)} /> Allow Payout Address Updates</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="kyc_required_for_withdraw" defaultChecked={Boolean(rules.kyc_required_for_withdraw)} /> Require KYC for Withdrawals</label>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Maintenance &amp; Announcements</h2>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="maintenance_mode" defaultChecked={Boolean(s?.maintenance_mode)} />
            Enable Maintenance Banner
          </label>
          <input name="maintenance_notice" defaultValue={s?.maintenance_notice ?? ''} placeholder="Maintenance notice text..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input name="announcement_banner" defaultValue={s?.announcement_banner ?? ''} placeholder="Platform announcement banner..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <button type="submit" className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
          Save All Settings
        </button>
      </form>
    </div>
  );
}
