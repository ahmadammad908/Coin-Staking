'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  bindAddressSchema,
  createInvestmentSchema,
  depositSchema,
  stakingPurchaseSchema,
  withdrawalSchema,
} from '@/lib/validators';
import { checkRateLimit } from '@/lib/rate-limit';

export interface UserActionResult {
  error?: string;
  success?: string;
}

export async function purchaseStakingAction(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  const { userId } = await requireUser();
  const rl = checkRateLimit(`stake:${userId}`, 10, 60_000);
  if (!rl.allowed) return { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` };

  const parsed = stakingPurchaseSchema.safeParse({
    usdAmount: formData.get('usdAmount'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid staking amount' };
  }

  const admin = createAdminClient();
  const { error } = await admin.rpc('purchase_staking', {
    p_user_id: userId,
    p_usd_amount: parsed.data.usdAmount,
  });

  if (error) return { error: error.message };

  revalidatePath('/');
  revalidatePath('/staking');
  revalidatePath('/summary');
  revalidatePath('/transactions');
  return { success: 'Staking purchase completed and recorded on the ledger.' };
}

export async function createInvestmentAction(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  const { userId, profile } = await requireUser();
  const rl = checkRateLimit(`invest:${userId}`, 10, 60_000);
  if (!rl.allowed) return { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` };

  const parsed = createInvestmentSchema.safeParse({
    planId: formData.get('planId'),
    amount: formData.get('amount'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid investment details' };
  }

  const admin = createAdminClient();
  const { data: settings } = await admin.from('platform_settings').select('business_rules').eq('id', 1).single();
  const kycRequired = Boolean(settings?.business_rules?.kyc_required_for_invest);
  if (kycRequired && profile.kyc_status !== 'VERIFIED') {
    return { error: 'KYC verification is required before investing.' };
  }

  const { error } = await admin.rpc('create_investment', {
    p_user_id: userId,
    p_plan_id: parsed.data.planId,
    p_amount: parsed.data.amount,
  });

  if (error) return { error: error.message };

  revalidatePath('/');
  revalidatePath('/invested');
  revalidatePath('/commissions');
  revalidatePath('/summary');
  revalidatePath('/transactions');
  return { success: 'Investment principal locked and plan activated.' };
}

export async function bindWithdrawalAddressAction(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  const { userId, profile } = await requireUser();
  const parsed = bindAddressSchema.safeParse({
    withdrawalAddress: formData.get('withdrawalAddress'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid withdrawal address' };
  }

  const admin = createAdminClient();
  const { data: settings } = await admin.from('platform_settings').select('business_rules').eq('id', 1).single();
  const allowUpdate = settings?.business_rules?.withdrawal_address_allow_update ?? true;

  if (profile.withdrawal_address && !allowUpdate) {
    return { error: 'Withdrawal address is locked and cannot be changed once bound.' };
  }

  const { error } = await admin
    .from('profiles')
    .update({
      withdrawal_address: parsed.data.withdrawalAddress,
      withdrawal_address_updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) return { error: error.message };

  await admin.from('audit_logs').insert({
    actor_id: userId,
    actor_role: profile.role,
    action: 'BIND_WITHDRAWAL_ADDRESS',
    target_type: 'profiles',
    target_id: userId,
    before_state: { withdrawal_address: profile.withdrawal_address },
    after_state: { withdrawal_address: parsed.data.withdrawalAddress },
    reason: 'User bound payout withdrawal address',
  });

  revalidatePath('/withdraw');
  return { success: 'Withdrawal address saved and bound to your account.' };
}

export async function requestWithdrawalAction(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  const { userId, profile } = await requireUser();
  const rl = checkRateLimit(`withdraw:${userId}`, 5, 60_000);
  if (!rl.allowed) return { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` };

  const parsed = withdrawalSchema.safeParse({
    amount: formData.get('amount'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid withdrawal amount' };
  }

  const admin = createAdminClient();
  const { data: settings } = await admin.from('platform_settings').select('business_rules').eq('id', 1).single();
  const kycRequired = Boolean(settings?.business_rules?.kyc_required_for_withdraw);
  if (kycRequired && profile.kyc_status !== 'VERIFIED') {
    return { error: 'KYC verification is required before withdrawing.' };
  }

  const { error } = await admin.rpc('request_withdrawal', {
    p_user_id: userId,
    p_amount: parsed.data.amount,
  });

  if (error) return { error: error.message };

  revalidatePath('/');
  revalidatePath('/withdraw');
  revalidatePath('/summary');
  revalidatePath('/transactions');
  return { success: 'Withdrawal request submitted and funds reserved in your ledger.' };
}

export async function submitDepositAction(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  const { userId, profile } = await requireUser();
  const rl = checkRateLimit(`deposit:${userId}`, 10, 60_000);
  if (!rl.allowed) return { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` };

  const parsed = depositSchema.safeParse({
    amount: formData.get('amount'),
    userNotes: formData.get('userNotes'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid deposit details' };
  }

  const file = formData.get('proofFile') as File | null;
  if (!file || file.size === 0) {
    return { error: 'Proof of payment image is required.' };
  }

  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return { error: 'Proof must be a PNG, JPEG, or WebP image.' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: 'Proof image must be 5 MB or smaller.' };
  }

  const admin = createAdminClient();
  const { data: settings } = await admin.from('platform_settings').select('*').eq('id', 1).single();

  if (settings?.business_rules?.kyc_required_for_deposit && profile.kyc_status !== 'VERIFIED') {
    return { error: 'KYC verification is required before submitting a deposit.' };
  }

  const minDep = Number(settings?.deposit_min_usd ?? 10);
  const maxDep = Number(settings?.deposit_max_usd ?? 250000);
  if (parsed.data.amount < minDep || parsed.data.amount > maxDep) {
    return { error: `Deposit amount must be between $${minDep} and $${maxDep}.` };
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${userId}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await admin.storage
    .from('deposit-proofs')
    .upload(storagePath, buffer, { contentType: file.type, upsert: false });

  if (uploadErr) {
    return { error: `Failed to upload proof: ${uploadErr.message}` };
  }

  const { error: insertErr } = await admin.from('deposit_requests').insert({
    user_id: userId,
    amount: parsed.data.amount,
    network_label: settings?.deposit_network_label ?? 'Centralized Manual Transfer',
    proof_path: storagePath,
    user_notes: parsed.data.userNotes || null,
    status: 'PENDING',
  });

  if (insertErr) {
    return { error: insertErr.message };
  }

  revalidatePath('/deposit');
  revalidatePath('/transactions');
  return { success: 'Deposit request submitted for administrator verification.' };
}
