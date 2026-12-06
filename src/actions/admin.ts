'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { adminPlanSchema } from '@/lib/validators';

export async function approveDepositAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const depositId = String(formData.get('depositId') ?? '');
  if (!depositId) return;

  const admin = createAdminClient();
  const { error } = await admin.rpc('approve_deposit', {
    p_deposit_id: depositId,
    p_admin_id: adminId,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/admin');
  revalidatePath('/admin/deposits');
  revalidatePath('/admin/audit-logs');
}

export async function rejectDepositAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const depositId = String(formData.get('depositId') ?? '');
  const reason = String(formData.get('reason') ?? '').trim() || 'Rejected by administrator';
  if (!depositId) return;

  const admin = createAdminClient();
  const { error } = await admin
    .from('deposit_requests')
    .update({
      status: 'REJECTED',
      rejection_reason: reason,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', depositId)
    .eq('status', 'PENDING');

  if (error) throw new Error(error.message);

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: 'REJECT_DEPOSIT',
    target_type: 'deposit_requests',
    target_id: depositId,
    before_state: { status: 'PENDING' },
    after_state: { status: 'REJECTED' },
    reason,
  });

  revalidatePath('/admin');
  revalidatePath('/admin/deposits');
  revalidatePath('/admin/audit-logs');
}

export async function completeWithdrawalAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const withdrawalId = String(formData.get('withdrawalId') ?? '');
  const externalRef = String(formData.get('externalReference') ?? '').trim();
  const adminNotes = String(formData.get('adminNotes') ?? '').trim();
  if (!withdrawalId || !externalRef) return;

  const admin = createAdminClient();
  const { error } = await admin.rpc('complete_withdrawal', {
    p_withdrawal_id: withdrawalId,
    p_admin_id: adminId,
    p_external_reference: externalRef,
    p_admin_notes: adminNotes || null,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/admin');
  revalidatePath('/admin/withdrawals');
  revalidatePath('/admin/audit-logs');
}

export async function rejectWithdrawalAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const withdrawalId = String(formData.get('withdrawalId') ?? '');
  const reason = String(formData.get('reason') ?? '').trim() || 'Rejected by administrator';
  if (!withdrawalId) return;

  const admin = createAdminClient();
  const { error } = await admin.rpc('release_withdrawal', {
    p_withdrawal_id: withdrawalId,
    p_actor_id: adminId,
    p_actor_role: 'ADMIN',
    p_new_status: 'REJECTED',
    p_reason: reason,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/admin');
  revalidatePath('/admin/withdrawals');
  revalidatePath('/admin/audit-logs');
}

export async function toggleUserStatusAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const targetId = String(formData.get('targetId') ?? '');
  const nextStatus = String(formData.get('nextStatus') ?? '') as 'ACTIVE' | 'SUSPENDED';
  const reason = String(formData.get('reason') ?? '').trim() || 'Admin status update';
  if (!targetId || (nextStatus !== 'ACTIVE' && nextStatus !== 'SUSPENDED')) return;

  const admin = createAdminClient();
  const { data: before } = await admin.from('profiles').select('status').eq('id', targetId).single();

  const { error } = await admin
    .from('profiles')
    .update({
      status: nextStatus,
      suspension_reason: nextStatus === 'SUSPENDED' ? reason : null,
    })
    .eq('id', targetId);

  if (error) throw new Error(error.message);

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: nextStatus === 'SUSPENDED' ? 'SUSPEND_USER' : 'REACTIVATE_USER',
    target_type: 'profiles',
    target_id: targetId,
    before_state: before,
    after_state: { status: nextStatus },
    reason,
  });

  revalidatePath('/admin/users');
  revalidatePath('/admin/audit-logs');
}

export async function updateCoinPriceAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const coinPrice = Number(formData.get('coinPriceUsd'));
  const minUsd = Number(formData.get('stakingMinUsd'));
  const maxUsd = Number(formData.get('stakingMaxUsd'));
  const reason = String(formData.get('reason') ?? '').trim() || 'Admin coin price update';

  if (!(coinPrice > 0) || !(minUsd > 0) || maxUsd < minUsd) return;

  const admin = createAdminClient();
  const { data: before } = await admin
    .from('platform_settings')
    .select('coin_price_usd, staking_min_usd, staking_max_usd')
    .eq('id', 1)
    .single();

  await admin
    .from('platform_settings')
    .update({
      coin_price_usd: coinPrice,
      staking_min_usd: minUsd,
      staking_max_usd: maxUsd,
    })
    .eq('id', 1);

  await admin.from('coin_price_history').insert({
    price_usd: coinPrice,
    changed_by: adminId,
    reason,
  });

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: 'UPDATE_COIN_PRICE',
    target_type: 'platform_settings',
    target_id: '1',
    before_state: before,
    after_state: { coin_price_usd: coinPrice, staking_min_usd: minUsd, staking_max_usd: maxUsd },
    reason,
  });

  revalidatePath('/admin/plans');
  revalidatePath('/staking');
  revalidatePath('/');
}

export async function savePlanAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const parsed = adminPlanSchema.safeParse({
    id: formData.get('id') || undefined,
    name: formData.get('name'),
    description: formData.get('description'),
    duration_days: formData.get('duration_days'),
    daily_return_pct: formData.get('daily_return_pct'),
    min_amount: formData.get('min_amount'),
    max_amount: formData.get('max_amount'),
    is_active: formData.get('is_active') === 'on',
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid plan');
  }

  const admin = createAdminClient();
  const { id, ...fields } = parsed.data;

  if (id) {
    await admin.from('investment_plans').update(fields).eq('id', id);
  } else {
    await admin.from('investment_plans').insert(fields);
  }

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: id ? 'UPDATE_PLAN' : 'CREATE_PLAN',
    target_type: 'investment_plans',
    target_id: id ?? fields.name,
    after_state: fields,
    reason: 'Admin investment plan configuration',
  });

  revalidatePath('/admin/plans');
  revalidatePath('/invested');
}

export async function updatePlatformSettingsAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const admin = createAdminClient();

  const { data: current } = await admin.from('platform_settings').select('*').eq('id', 1).single();

  const businessRules = {
    ...(current?.business_rules ?? {}),
    maturity_principal_action: String(formData.get('maturity_principal_action') ?? 'AUTO_RELEASE'),
    daily_return_basis: String(formData.get('daily_return_basis') ?? 'CALENDAR_DAYS'),
    include_weekends: formData.get('include_weekends') === 'on',
    daily_accrual_time_utc: String(formData.get('daily_accrual_time_utc') ?? '00:00'),
    early_exit_allowed: formData.get('early_exit_allowed') === 'on',
    early_exit_penalty_pct: Number(formData.get('early_exit_penalty_pct') ?? 10),
    staking_allow_redemption: formData.get('staking_allow_redemption') === 'on',
    coin_price_affects_existing: formData.get('coin_price_affects_existing') === 'on',
    referral_commission_base: String(formData.get('referral_commission_base') ?? 'GROSS_AMOUNT'),
    referral_commission_timing: String(formData.get('referral_commission_timing') ?? 'IMMEDIATE_ON_APPROVAL'),
    withdrawal_address_allow_update: formData.get('withdrawal_address_allow_update') === 'on',
    kyc_required_for_deposit: formData.get('kyc_required_for_deposit') === 'on',
    kyc_required_for_invest: formData.get('kyc_required_for_invest') === 'on',
    kyc_required_for_withdraw: formData.get('kyc_required_for_withdraw') === 'on',
  };

  const payload = {
    platform_name: String(formData.get('platform_name') ?? current?.platform_name),
    company_deposit_address: String(formData.get('company_deposit_address') ?? current?.company_deposit_address),
    deposit_network_label: String(formData.get('deposit_network_label') ?? current?.deposit_network_label),
    deposit_min_usd: Number(formData.get('deposit_min_usd') ?? 10),
    deposit_max_usd: Number(formData.get('deposit_max_usd') ?? 250000),
    withdrawal_min_usd: Number(formData.get('withdrawal_min_usd') ?? 10),
    withdrawal_max_usd: Number(formData.get('withdrawal_max_usd') ?? 50000),
    withdrawal_fee_pct: Number(formData.get('withdrawal_fee_pct') ?? 1.5),
    referral_l1_pct: Number(formData.get('referral_l1_pct') ?? 5),
    referral_l2_pct: Number(formData.get('referral_l2_pct') ?? 2.5),
    referral_l3_pct: Number(formData.get('referral_l3_pct') ?? 1),
    maintenance_mode: formData.get('maintenance_mode') === 'on',
    maintenance_notice: String(formData.get('maintenance_notice') ?? '') || null,
    announcement_banner: String(formData.get('announcement_banner') ?? '') || null,
    business_rules: businessRules,
  };

  await admin.from('platform_settings').update(payload).eq('id', 1);

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: 'UPDATE_PLATFORM_SETTINGS',
    target_type: 'platform_settings',
    target_id: '1',
    before_state: current,
    after_state: payload,
    reason: 'Admin updated platform & business rules configuration',
  });

  revalidatePath('/admin/settings');
  revalidatePath('/');
}

export async function runDailyAccrualAction() {
  const { userId: adminId } = await requireAdmin();
  const admin = createAdminClient();
  const { data: processedCount, error } = await admin.rpc('accrue_daily_earnings');
  if (error) throw new Error(error.message);

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: 'RUN_DAILY_ACCRUAL',
    target_type: 'investments',
    target_id: 'batch',
    after_state: { processed_count: processedCount },
    reason: 'Manual admin trigger for daily earnings accrual',
  });

  revalidatePath('/admin');
  revalidatePath('/invested');
  revalidatePath('/');
}

export async function reverseInvestmentAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const investmentId = String(formData.get('investmentId') ?? '');
  const reason = String(formData.get('reason') ?? '').trim() || 'Reversed by administrator';
  if (!investmentId) return;

  const admin = createAdminClient();
  const { error } = await admin.rpc('reverse_investment_and_commissions', {
    p_investment_id: investmentId,
    p_admin_id: adminId,
    p_reason: reason,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/admin/users');
  revalidatePath('/admin/audit-logs');
  revalidatePath('/invested');
  revalidatePath('/commissions');
}

export async function updateKycStatusAction(formData: FormData) {
  const { userId: adminId } = await requireAdmin();
  const targetId = String(formData.get('targetId') ?? '');
  const kycStatus = String(formData.get('kycStatus') ?? '') as 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  if (!targetId || !['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'].includes(kycStatus)) return;

  const admin = createAdminClient();
  const { data: before } = await admin.from('profiles').select('kyc_status').eq('id', targetId).single();

  const { error } = await admin
    .from('profiles')
    .update({ kyc_status: kycStatus })
    .eq('id', targetId);

  if (error) throw new Error(error.message);

  await admin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'ADMIN',
    action: 'UPDATE_KYC_STATUS',
    target_type: 'profiles',
    target_id: targetId,
    before_state: before,
    after_state: { kyc_status: kycStatus },
    reason: 'Admin updated user KYC status',
  });

  revalidatePath(`/admin/users/${targetId}`);
  revalidatePath('/admin/users');
  revalidatePath('/admin/audit-logs');
}
