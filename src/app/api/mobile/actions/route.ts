import { NextResponse } from 'next/server';
import { requireMobileUser } from '@/lib/auth/mobile';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  bindAddressSchema,
  createInvestmentSchema,
  stakingPurchaseSchema,
  withdrawalSchema,
} from '@/lib/validators';

export async function POST(request: Request) {
  const auth = await requireMobileUser(request);
  if (!auth.ok) return auth.response;

  const { userId, profile } = auth;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const action = String(body.action ?? '');
  const admin = createAdminClient();

  if (action === 'purchase_staking') {
    const rl = checkRateLimit(`stake:${userId}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const parsed = stakingPurchaseSchema.safeParse({ usdAmount: body.usdAmount });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid staking amount' },
        { status: 400 }
      );
    }

    const { error } = await admin.rpc('purchase_staking', {
      p_user_id: userId,
      p_usd_amount: parsed.data.usdAmount,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({
      success: 'Staking purchase completed and recorded on the ledger.',
    });
  }

  if (action === 'create_investment') {
    const rl = checkRateLimit(`invest:${userId}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const parsed = createInvestmentSchema.safeParse({
      planId: body.planId,
      amount: body.amount,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid investment details' },
        { status: 400 }
      );
    }

    const { data: settings } = await admin
      .from('platform_settings')
      .select('business_rules')
      .eq('id', 1)
      .single();
    const kycRequired = Boolean(settings?.business_rules?.kyc_required_for_invest);
    if (kycRequired && profile.kyc_status !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'KYC verification is required before investing.' },
        { status: 403 }
      );
    }

    const { error } = await admin.rpc('create_investment', {
      p_user_id: userId,
      p_plan_id: parsed.data.planId,
      p_amount: parsed.data.amount,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({ success: 'Investment principal locked and plan activated.' });
  }

  if (action === 'bind_withdrawal_address') {
    const parsed = bindAddressSchema.safeParse({
      withdrawalAddress: body.withdrawalAddress,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid withdrawal address' },
        { status: 400 }
      );
    }

    const { data: settings } = await admin
      .from('platform_settings')
      .select('business_rules')
      .eq('id', 1)
      .single();
    const allowUpdate = settings?.business_rules?.withdrawal_address_allow_update ?? true;

    if (profile.withdrawal_address && !allowUpdate) {
      return NextResponse.json(
        { error: 'Withdrawal address is locked and cannot be changed once bound.' },
        { status: 403 }
      );
    }

    const { error } = await admin
      .from('profiles')
      .update({
        withdrawal_address: parsed.data.withdrawalAddress,
        withdrawal_address_updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from('audit_logs').insert({
      actor_id: userId,
      actor_role: profile.role,
      action: 'BIND_WITHDRAWAL_ADDRESS',
      target_type: 'profiles',
      target_id: userId,
      before_state: { withdrawal_address: profile.withdrawal_address },
      after_state: { withdrawal_address: parsed.data.withdrawalAddress },
      reason: 'User bound payout withdrawal address (mobile)',
    });

    return NextResponse.json({
      success: 'Withdrawal address saved and bound to your account.',
    });
  }

  if (action === 'request_withdrawal') {
    const rl = checkRateLimit(`withdraw:${userId}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const parsed = withdrawalSchema.safeParse({ amount: body.amount });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid withdrawal amount' },
        { status: 400 }
      );
    }

    const { data: settings } = await admin
      .from('platform_settings')
      .select('business_rules')
      .eq('id', 1)
      .single();
    const kycRequired = Boolean(settings?.business_rules?.kyc_required_for_withdraw);
    if (kycRequired && profile.kyc_status !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'KYC verification is required before withdrawing.' },
        { status: 403 }
      );
    }

    const { error } = await admin.rpc('request_withdrawal', {
      p_user_id: userId,
      p_amount: parsed.data.amount,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({
      success: 'Withdrawal request submitted and funds reserved in your ledger.',
    });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
