import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for') ?? 'unknown';
  const rl = checkRateLimit(`sponsor-check:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Please wait ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  let body: { sponsorCode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const cleanCode = String(body.sponsorCode ?? '').trim().toUpperCase();
  if (!cleanCode) {
    return NextResponse.json({ valid: true });
  }

  const admin = createAdminClient();
  const { data: sponsor } = await admin
    .from('profiles')
    .select('id')
    .eq('referral_code', cleanCode)
    .maybeSingle();

  if (!sponsor) {
    return NextResponse.json(
      { valid: false, error: 'Invalid referral code. Please check with your sponsor or leave blank.' },
      { status: 400 }
    );
  }

  return NextResponse.json({ valid: true });
}
