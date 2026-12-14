import 'server-only';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface AuthProfile {
  id: string;
  full_name: string;
  email: string;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  suspension_reason: string | null;
  referral_code: string;
  sponsor_id: string | null;
  withdrawal_address: string | null;
  withdrawal_address_updated_at: string | null;
  kyc_status: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  created_at: string;
}

export async function getSessionUserAndProfile(): Promise<{
  userId: string;
  profile: AuthProfile;
  isReturningUser: boolean;
} | null> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const isReturningUser = Boolean(user.user_metadata?.has_logged_out);

  const admin = createAdminClient();
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (existingProfile) {
    return { userId: user.id, profile: existingProfile as AuthProfile, isReturningUser };
  }

  // Auto-provision profile if user existed in auth.users before DB trigger was installed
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
    return null;
  }

  return { userId: user.id, profile: createdProfile as AuthProfile, isReturningUser };
}

export async function requireUser(): Promise<{
  userId: string;
  profile: AuthProfile;
  isReturningUser: boolean;
}> {
  const session = await getSessionUserAndProfile();
  if (!session) {
    redirect('/login');
  }
  if (session.profile.status === 'SUSPENDED') {
    redirect('/login?suspended=1');
  }
  return session;
}

export async function requireAdmin(): Promise<{ userId: string; profile: AuthProfile }> {
  const session = await requireUser();
  if (session.profile.role !== 'ADMIN') {
    redirect('/');
  }
  return session;
}
