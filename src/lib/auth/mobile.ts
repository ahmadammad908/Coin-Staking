import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { AuthProfile } from '@/lib/auth/guards';

export type MobileAuthResult =
  | { ok: true; userId: string; profile: AuthProfile }
  | { ok: false; response: NextResponse };

export async function requireMobileUser(request: Request): Promise<MobileAuthResult> {
  const authHeader = request.headers.get('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Missing Bearer token.' }, { status: 401 }),
    };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Server Supabase configuration missing.' }, { status: 500 }),
    };
  }

  const supabase = createSupabaseClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 }),
    };
  }

  const admin = createAdminClient();
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  let profile = existingProfile as AuthProfile | null;

  if (!profile) {
    const fallbackName =
      String(user.user_metadata?.full_name ?? '').trim() ||
      (user.email ? user.email.split('@')[0] : 'Member');
    const referralCode = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

    const { data: createdProfile, error: insertErr } = await admin
      .from('profiles')
      .insert({
        id: user.id,
        full_name: fallbackName.length >= 2 ? fallbackName : `${fallbackName} User`,
        email: user.email ?? '',
        role: 'USER',
        status: 'ACTIVE',
        referral_code: referralCode,
      })
      .select('*')
      .single();

    if (insertErr || !createdProfile) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Profile unavailable.' }, { status: 403 }),
      };
    }
    profile = createdProfile as AuthProfile;
  }

  if (profile.status === 'SUSPENDED') {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Account suspended${profile.suspension_reason ? `: ${profile.suspension_reason}` : '.'}`,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, userId: user.id, profile };
}
