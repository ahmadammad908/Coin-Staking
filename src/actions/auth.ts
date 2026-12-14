'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { signUpSchema, loginSchema } from '@/lib/validators';
import { checkRateLimit } from '@/lib/rate-limit';

export interface ActionState {
  error?: string;
  success?: string;
  email?: string;
}

export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const hdrs = await headers();
  const ip = hdrs.get('x-forwarded-for') ?? 'unknown';
  const rl = checkRateLimit(`signup:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return { error: `Too many attempts. Please wait ${rl.retryAfterSec}s and try again.` };
  }

  const parsed = signUpSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    sponsorCode: formData.get('sponsorCode'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid registration details' };
  }

  const { fullName, email, password, sponsorCode } = parsed.data;
  const cleanCode = sponsorCode?.trim().toUpperCase();

  if (cleanCode) {
    try {
      const admin = createAdminClient();
      const { data: sponsor } = await admin
        .from('profiles')
        .select('id')
        .eq('referral_code', cleanCode)
        .maybeSingle();

      if (!sponsor) {
        return { error: 'Invalid referral code. Please check with your sponsor or leave blank.' };
      }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Server configuration error' };
    }
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl}/api/auth/callback`,
      data: {
        full_name: fullName,
        sponsor_code: cleanCode || undefined,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    revalidatePath('/', 'layout');
    redirect('/');
  }

  return {
    success: 'Account created! Please check your email to verify your address before signing in.',
    email,
  };
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const hdrs = await headers();
  const ip = hdrs.get('x-forwarded-for') ?? 'unknown';
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return { error: `Too many login attempts. Try again in ${rl.retryAfterSec}s.` };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid credentials' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: error.message };
  }

  if (data.user) {
    try {
      const admin = createAdminClient();
      const { data: profile } = await admin
        .from('profiles')
        .select('status, suspension_reason')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profile?.status === 'SUSPENDED') {
        await supabase.auth.signOut();
        return {
          error: `Account suspended${profile.suspension_reason ? `: ${profile.suspension_reason}` : '.'}`,
        };
      }
    } catch (err) {
      return {
        error: err instanceof Error
          ? `Server configuration error: ${err.message}`
          : 'Unable to verify account profile.',
      };
    }
  }

  revalidatePath('/', 'layout');
  redirect('/');
}

export async function logoutAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    try {
      const admin = createAdminClient();
      await admin.auth.admin.updateUserById(user.id, {
        user_metadata: {
          ...user.user_metadata,
          has_logged_out: true,
        },
      });
    } catch {
      // Non-blocking so sign-out always completes
    }
  }
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get('email') ?? '').trim();
  if (!email) return { error: 'Email is required' };

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/api/auth/callback?next=/reset-password`,
  });

  if (error) return { error: error.message };

  return { success: 'If an account exists for that email, a password reset link has been sent.' };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get('password') ?? '');
  if (password.length < 8) return { error: 'Password must be at least 8 characters' };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) return { error: error.message };

  redirect('/login?reset=1');
}
