import { NextResponse } from 'next/server';
import { requireMobileUser } from '@/lib/auth/mobile';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rate-limit';
import { depositSchema } from '@/lib/validators';

export async function POST(request: Request) {
  const auth = await requireMobileUser(request);
  if (!auth.ok) return auth.response;

  const { userId, profile } = auth;
  const rl = checkRateLimit(`deposit:${userId}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data.' }, { status: 400 });
  }

  const parsed = depositSchema.safeParse({
    amount: formData.get('amount'),
    userNotes: formData.get('userNotes'),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid deposit details' },
      { status: 400 }
    );
  }

  const file = formData.get('proofFile') as File | null;
  if (!file || file.size === 0) {
    return NextResponse.json({ error: 'Proof of payment image is required.' }, { status: 400 });
  }

  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json(
      { error: 'Proof must be a PNG, JPEG, or WebP image.' },
      { status: 400 }
    );
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'Proof image must be 5 MB or smaller.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from('platform_settings')
    .select('*')
    .eq('id', 1)
    .single();

  if (settings?.business_rules?.kyc_required_for_deposit && profile.kyc_status !== 'VERIFIED') {
    return NextResponse.json(
      { error: 'KYC verification is required before submitting a deposit.' },
      { status: 403 }
    );
  }

  const minDep = Number(settings?.deposit_min_usd ?? 10);
  const maxDep = Number(settings?.deposit_max_usd ?? 250000);
  if (parsed.data.amount < minDep || parsed.data.amount > maxDep) {
    return NextResponse.json(
      { error: `Deposit amount must be between $${minDep} and $${maxDep}.` },
      { status: 400 }
    );
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${userId}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await admin.storage
    .from('deposit-proofs')
    .upload(storagePath, buffer, { contentType: file.type, upsert: false });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Failed to upload proof: ${uploadErr.message}` },
      { status: 500 }
    );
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
    return NextResponse.json({ error: insertErr.message }, { status: 400 });
  }

  return NextResponse.json({
    success: 'Deposit request submitted for administrator verification.',
  });
}
