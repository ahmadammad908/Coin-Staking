-- 0001_profiles_and_auth.sql
-- User profiles, RBAC, referral hierarchy & circular/self-referral protection

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  suspension_reason text,
  referral_code text NOT NULL UNIQUE,
  sponsor_id uuid REFERENCES public.profiles(id),
  withdrawal_address text,
  withdrawal_address_updated_at timestamptz,
  kyc_status text NOT NULL DEFAULT 'UNVERIFIED' CHECK (kyc_status IN ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_sponsor_id ON public.profiles(sponsor_id);
CREATE INDEX IF NOT EXISTS idx_profiles_referral_code ON public.profiles(referral_code);
CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(role, status);

-- Updated-at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent self-referrals, immutable sponsor_id once set, and circular referral chains
CREATE OR REPLACE FUNCTION public.guard_referral_hierarchy()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cycle_found boolean := false;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.sponsor_id IS NOT NULL AND NEW.sponsor_id IS DISTINCT FROM OLD.sponsor_id THEN
    RAISE EXCEPTION 'Sponsor cannot be changed once assigned';
  END IF;

  IF NEW.sponsor_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.sponsor_id = NEW.id THEN
    RAISE EXCEPTION 'Self-referral is not permitted';
  END IF;

  WITH RECURSIVE ancestors AS (
    SELECT id, sponsor_id, 1 AS depth
    FROM public.profiles
    WHERE id = NEW.sponsor_id
    UNION ALL
    SELECT p.id, p.sponsor_id, a.depth + 1
    FROM public.profiles p
    INNER JOIN ancestors a ON p.id = a.sponsor_id
    WHERE a.depth < 100
  )
  SELECT EXISTS (
    SELECT 1 FROM ancestors WHERE id = NEW.id
  ) INTO v_cycle_found;

  IF v_cycle_found THEN
    RAISE EXCEPTION 'Circular referral chain detected';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_referral_hierarchy ON public.profiles;
CREATE TRIGGER trg_guard_referral_hierarchy
  BEFORE INSERT OR UPDATE OF sponsor_id ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_referral_hierarchy();

-- Generate unique 8-char uppercase referral code (uses built-in PG functions, no extension schema dependency)
CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_code text;
  v_exists boolean;
BEGIN
  LOOP
    v_code := upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 8));
    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE referral_code = v_code) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  RETURN v_code;
END;
$$;

-- Sync new auth.users row into public.profiles
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_sponsor_code text;
  v_sponsor_id uuid;
  v_ref_code text;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(NEW.email, 'User'), '@', 1));
  v_sponsor_code := NULLIF(upper(trim(COALESCE(NEW.raw_user_meta_data->>'sponsor_code', ''))), '');

  IF v_sponsor_code IS NOT NULL THEN
    SELECT id INTO v_sponsor_id
    FROM public.profiles
    WHERE referral_code = v_sponsor_code
    LIMIT 1;
  END IF;

  v_ref_code := public.generate_referral_code();

  INSERT INTO public.profiles (id, full_name, email, role, status, referral_code, sponsor_id)
  VALUES (NEW.id, v_full_name, NEW.email, 'USER', 'ACTIVE', v_ref_code, v_sponsor_id);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();
