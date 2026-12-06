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
-- 0002_ledger_and_rpcs.sql
-- Internal double-entry ledger, immutable journal/entries, account provisioning & atomic transfer helper

CREATE TABLE IF NOT EXISTS public.ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  account_type text NOT NULL CHECK (account_type IN (
    'USER_AVAILABLE',
    'USER_LOCKED_INVESTMENT',
    'USER_PENDING_WITHDRAWAL',
    'USER_STAKING_COST',
    'PLATFORM_TREASURY',
    'PLATFORM_EXPENSE_EARNINGS',
    'PLATFORM_EXPENSE_REFERRAL'
  )),
  currency text NOT NULL DEFAULT 'USD',
  balance numeric(18,6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_user_account_non_negative CHECK (
    balance >= 0 OR account_type LIKE 'PLATFORM_%'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ledger_accounts_user_type_currency
  ON public.ledger_accounts (COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid), account_type, currency);

CREATE INDEX IF NOT EXISTS idx_ledger_accounts_user_id ON public.ledger_accounts(user_id);

DROP TRIGGER IF EXISTS trg_ledger_accounts_updated_at ON public.ledger_accounts;
CREATE TRIGGER trg_ledger_accounts_updated_at
  BEFORE UPDATE ON public.ledger_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ledger_journals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_type text NOT NULL CHECK (journal_type IN (
    'DEPOSIT_APPROVAL',
    'WITHDRAWAL_RESERVE',
    'WITHDRAWAL_RELEASE',
    'WITHDRAWAL_COMPLETE',
    'STAKING_PURCHASE',
    'INVESTMENT_LOCK',
    'INVESTMENT_MATURITY',
    'INVESTMENT_REVERSAL',
    'DAILY_EARNING',
    'REFERRAL_COMMISSION',
    'REFERRAL_REVERSAL',
    'ADMIN_ADJUSTMENT'
  )),
  reference_type text NOT NULL,
  reference_id uuid NOT NULL,
  idempotency_key text UNIQUE,
  description text NOT NULL,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledger_journals_ref ON public.ledger_journals(reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_ledger_journals_created_at ON public.ledger_journals(created_at DESC);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id uuid NOT NULL REFERENCES public.ledger_journals(id) ON DELETE RESTRICT,
  account_id uuid NOT NULL REFERENCES public.ledger_accounts(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  amount numeric(18,6) NOT NULL CHECK (amount > 0),
  balance_after numeric(18,6) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_journal_id ON public.ledger_entries(journal_id);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_account_id ON public.ledger_entries(account_id, created_at DESC);

-- Immutability guard: ledger journals and entries can NEVER be updated or deleted
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Ledger records are immutable and cannot be modified or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_ledger_journals ON public.ledger_journals;
CREATE TRIGGER trg_immutable_ledger_journals
  BEFORE UPDATE OR DELETE ON public.ledger_journals
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_immutable_ledger_entries ON public.ledger_entries;
CREATE TRIGGER trg_immutable_ledger_entries
  BEFORE UPDATE OR DELETE ON public.ledger_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

-- Provision standard user ledger accounts on profile creation
CREATE OR REPLACE FUNCTION public.provision_user_ledger_accounts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.ledger_accounts (user_id, account_type, currency, balance)
  VALUES
    (NEW.id, 'USER_AVAILABLE', 'USD', 0),
    (NEW.id, 'USER_LOCKED_INVESTMENT', 'USD', 0),
    (NEW.id, 'USER_PENDING_WITHDRAWAL', 'USD', 0),
    (NEW.id, 'USER_STAKING_COST', 'USD', 0)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provision_user_ledger ON public.profiles;
CREATE TRIGGER trg_provision_user_ledger
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.provision_user_ledger_accounts();

-- Seed platform system accounts
INSERT INTO public.ledger_accounts (user_id, account_type, currency, balance)
VALUES
  (NULL, 'PLATFORM_TREASURY', 'USD', 0),
  (NULL, 'PLATFORM_EXPENSE_EARNINGS', 'USD', 0),
  (NULL, 'PLATFORM_EXPENSE_REFERRAL', 'USD', 0)
ON CONFLICT DO NOTHING;

-- Helper to fetch a ledger account ID
CREATE OR REPLACE FUNCTION public.get_ledger_account_id(p_user_id uuid, p_account_type text)
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT id
  FROM public.ledger_accounts
  WHERE account_type = p_account_type
    AND currency = 'USD'
    AND (
      (p_user_id IS NULL AND user_id IS NULL)
      OR user_id = p_user_id
    )
  LIMIT 1;
$$;

-- Atomic double-entry transfer between two ledger accounts with deterministic row locking
CREATE OR REPLACE FUNCTION public.post_ledger_transfer(
  p_from_account_id uuid,
  p_to_account_id uuid,
  p_amount numeric,
  p_journal_type text,
  p_reference_type text,
  p_reference_id uuid,
  p_description text,
  p_created_by uuid,
  p_idempotency_key text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_journal uuid;
  v_journal_id uuid;
  v_from_acc public.ledger_accounts%ROWTYPE;
  v_to_acc public.ledger_accounts%ROWTYPE;
  v_first_id uuid;
  v_second_id uuid;
  v_from_after numeric(18,6);
  v_to_after numeric(18,6);
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be positive';
  END IF;

  IF p_from_account_id = p_to_account_id THEN
    RAISE EXCEPTION 'Source and destination ledger accounts must differ';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_existing_journal
    FROM public.ledger_journals
    WHERE idempotency_key = p_idempotency_key;

    IF v_existing_journal IS NOT NULL THEN
      RETURN v_existing_journal;
    END IF;
  END IF;

  -- Lock in deterministic order to prevent deadlocks
  IF p_from_account_id < p_to_account_id THEN
    v_first_id := p_from_account_id;
    v_second_id := p_to_account_id;
  ELSE
    v_first_id := p_to_account_id;
    v_second_id := p_from_account_id;
  END IF;

  PERFORM 1 FROM public.ledger_accounts WHERE id = v_first_id FOR UPDATE;
  PERFORM 1 FROM public.ledger_accounts WHERE id = v_second_id FOR UPDATE;

  SELECT * INTO v_from_acc FROM public.ledger_accounts WHERE id = p_from_account_id;
  SELECT * INTO v_to_acc FROM public.ledger_accounts WHERE id = p_to_account_id;

  IF v_from_acc.id IS NULL OR v_to_acc.id IS NULL THEN
    RAISE EXCEPTION 'Ledger account not found';
  END IF;

  v_from_after := v_from_acc.balance - p_amount;
  v_to_after := v_to_acc.balance + p_amount;

  IF v_from_acc.account_type LIKE 'USER_%' AND v_from_after < 0 THEN
    RAISE EXCEPTION 'Insufficient balance in % (available: %, requested: %)', v_from_acc.account_type, v_from_acc.balance, p_amount;
  END IF;

  INSERT INTO public.ledger_journals (
    journal_type, reference_type, reference_id, idempotency_key, description, created_by
  ) VALUES (
    p_journal_type, p_reference_type, p_reference_id, p_idempotency_key, p_description, p_created_by
  ) RETURNING id INTO v_journal_id;

  UPDATE public.ledger_accounts SET balance = v_from_after WHERE id = p_from_account_id;
  UPDATE public.ledger_accounts SET balance = v_to_after WHERE id = p_to_account_id;

  INSERT INTO public.ledger_entries (journal_id, account_id, direction, amount, balance_after)
  VALUES
    (v_journal_id, p_from_account_id, 'DEBIT', p_amount, v_from_after),
    (v_journal_id, p_to_account_id, 'CREDIT', p_amount, v_to_after);

  RETURN v_journal_id;
END;
$$;

-- Reconcile user ledger accounts against raw ledger_entries
CREATE OR REPLACE FUNCTION public.reconcile_user_balances(p_user_id uuid)
RETURNS TABLE (
  account_type text,
  cached_balance numeric(18,6),
  computed_balance numeric(18,6),
  is_reconciled boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    la.account_type,
    la.balance AS cached_balance,
    COALESCE(SUM(
      CASE WHEN le.direction = 'CREDIT' THEN le.amount
           WHEN le.direction = 'DEBIT' THEN -le.amount
           ELSE 0 END
    ), 0)::numeric(18,6) AS computed_balance,
    la.balance = COALESCE(SUM(
      CASE WHEN le.direction = 'CREDIT' THEN le.amount
           WHEN le.direction = 'DEBIT' THEN -le.amount
           ELSE 0 END
    ), 0)::numeric(18,6) AS is_reconciled
  FROM public.ledger_accounts la
  LEFT JOIN public.ledger_entries le ON le.account_id = la.id
  WHERE la.user_id = p_user_id
  GROUP BY la.id, la.account_type, la.balance;
$$;
-- 0003_core_modules.sql
-- Core business tables, immutable audit logs, and atomic PostgreSQL RPCs

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  platform_name text NOT NULL DEFAULT 'ApexYield Capital',
  currency_code text NOT NULL DEFAULT 'USD',
  coin_symbol text NOT NULL DEFAULT 'AXC',
  coin_price_usd numeric(18,6) NOT NULL DEFAULT 1.250000 CHECK (coin_price_usd > 0),
  staking_min_usd numeric(18,2) NOT NULL DEFAULT 10.00 CHECK (staking_min_usd > 0),
  staking_max_usd numeric(18,2) NOT NULL DEFAULT 100000.00,
  company_deposit_address text NOT NULL DEFAULT 'TRC20: TAdminConfiguredDepositAddress001',
  deposit_network_label text NOT NULL DEFAULT 'USDT (TRC-20 / Centralized Manual Verification)',
  deposit_min_usd numeric(18,2) NOT NULL DEFAULT 10.00,
  deposit_max_usd numeric(18,2) NOT NULL DEFAULT 250000.00,
  withdrawal_min_usd numeric(18,2) NOT NULL DEFAULT 10.00,
  withdrawal_max_usd numeric(18,2) NOT NULL DEFAULT 50000.00,
  withdrawal_fee_pct numeric(5,2) NOT NULL DEFAULT 1.50 CHECK (withdrawal_fee_pct >= 0 AND withdrawal_fee_pct <= 50),
  referral_l1_pct numeric(5,2) NOT NULL DEFAULT 5.00 CHECK (referral_l1_pct >= 0 AND referral_l1_pct <= 50),
  referral_l2_pct numeric(5,2) NOT NULL DEFAULT 2.50 CHECK (referral_l2_pct >= 0 AND referral_l2_pct <= 50),
  referral_l3_pct numeric(5,2) NOT NULL DEFAULT 1.00 CHECK (referral_l3_pct >= 0 AND referral_l3_pct <= 50),
  maintenance_mode boolean NOT NULL DEFAULT false,
  maintenance_notice text,
  announcement_banner text,
  -- 11 Configurable Business Rules (stored as structured JSONB)
  business_rules jsonb NOT NULL DEFAULT '{
    "maturity_principal_action": "AUTO_RELEASE",
    "daily_return_basis": "CALENDAR_DAYS",
    "include_weekends": true,
    "daily_accrual_time_utc": "00:00",
    "accrual_timezone": "UTC",
    "early_exit_allowed": false,
    "early_exit_penalty_pct": 10,
    "staking_allow_redemption": false,
    "staking_redemption_fee_pct": 2,
    "coin_price_affects_existing": true,
    "referral_commission_base": "GROSS_AMOUNT",
    "referral_commission_timing": "IMMEDIATE_ON_APPROVAL",
    "withdrawal_address_allow_update": true,
    "withdrawal_address_cooling_hours": 0,
    "kyc_required_for_deposit": false,
    "kyc_required_for_invest": false,
    "kyc_required_for_withdraw": false
  }'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coin_price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  price_usd numeric(18,6) NOT NULL CHECK (price_usd > 0),
  changed_by uuid REFERENCES public.profiles(id),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staking_holdings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  usd_amount numeric(18,6) NOT NULL CHECK (usd_amount > 0),
  coin_quantity numeric(18,8) NOT NULL CHECK (coin_quantity > 0),
  purchase_price_usd numeric(18,6) NOT NULL CHECK (purchase_price_usd > 0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REDEEMED', 'CANCELLED')),
  journal_id uuid REFERENCES public.ledger_journals(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_staking_holdings_user_id ON public.staking_holdings(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.investment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_days integer NOT NULL CHECK (duration_days > 0),
  daily_return_pct numeric(7,4) NOT NULL CHECK (daily_return_pct > 0 AND daily_return_pct <= 100),
  min_amount numeric(18,2) NOT NULL CHECK (min_amount > 0),
  max_amount numeric(18,2) NOT NULL CHECK (max_amount >= min_amount),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  plan_id uuid NOT NULL REFERENCES public.investment_plans(id) ON DELETE RESTRICT,
  plan_name text NOT NULL,
  principal_amount numeric(18,6) NOT NULL CHECK (principal_amount > 0),
  daily_return_pct numeric(7,4) NOT NULL CHECK (daily_return_pct > 0 AND daily_return_pct <= 100),
  duration_days integer NOT NULL CHECK (duration_days > 0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'REJECTED')),
  start_at timestamptz NOT NULL DEFAULT now(),
  end_at timestamptz NOT NULL,
  days_accrued integer NOT NULL DEFAULT 0,
  cumulative_earnings numeric(18,6) NOT NULL DEFAULT 0,
  last_accrued_date date,
  lock_journal_id uuid REFERENCES public.ledger_journals(id),
  maturity_journal_id uuid REFERENCES public.ledger_journals(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_investments_user_id ON public.investments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_investments_status ON public.investments(status);

CREATE TABLE IF NOT EXISTS public.investment_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id uuid NOT NULL REFERENCES public.investments(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  accrual_date date NOT NULL,
  amount numeric(18,6) NOT NULL CHECK (amount > 0),
  journal_id uuid NOT NULL REFERENCES public.ledger_journals(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (investment_id, accrual_date)
);
CREATE INDEX IF NOT EXISTS idx_investment_earnings_user_id ON public.investment_earnings(user_id, accrual_date DESC);

CREATE TABLE IF NOT EXISTS public.referral_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  source_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  investment_id uuid NOT NULL REFERENCES public.investments(id) ON DELETE RESTRICT,
  level integer NOT NULL CHECK (level IN (1, 2, 3)),
  rate_pct numeric(6,3) NOT NULL CHECK (rate_pct >= 0),
  base_amount numeric(18,6) NOT NULL CHECK (base_amount > 0),
  commission_amount numeric(18,6) NOT NULL CHECK (commission_amount >= 0),
  status text NOT NULL DEFAULT 'CREDITED' CHECK (status IN ('PENDING', 'CREDITED', 'REVERSED')),
  journal_id uuid REFERENCES public.ledger_journals(id),
  reversal_journal_id uuid REFERENCES public.ledger_journals(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (investment_id, level)
);
CREATE INDEX IF NOT EXISTS idx_referral_commissions_beneficiary ON public.referral_commissions(beneficiary_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.deposit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount numeric(18,6) NOT NULL CHECK (amount > 0),
  network_label text NOT NULL,
  proof_path text NOT NULL,
  user_notes text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  rejection_reason text,
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  journal_id uuid REFERENCES public.ledger_journals(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_deposit_requests_user_id ON public.deposit_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deposit_requests_status ON public.deposit_requests(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount numeric(18,6) NOT NULL CHECK (amount > 0),
  fee_amount numeric(18,6) NOT NULL DEFAULT 0 CHECK (fee_amount >= 0),
  net_amount numeric(18,6) NOT NULL CHECK (net_amount > 0),
  destination_address text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PAID')),
  external_reference text,
  admin_notes text,
  rejection_reason text,
  reserve_journal_id uuid REFERENCES public.ledger_journals(id),
  complete_journal_id uuid REFERENCES public.ledger_journals(id),
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_user_id ON public.withdrawal_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_status ON public.withdrawal_requests(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id),
  actor_role text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  before_state jsonb,
  after_state jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs(target_type, target_id);

DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON public.audit_logs;
CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

-- ============================================================================
-- ATOMIC BUSINESS WORKFLOW RPCs
-- ============================================================================

-- 1. Approve Deposit (credits USER_AVAILABLE from PLATFORM_TREASURY once)
CREATE OR REPLACE FUNCTION public.approve_deposit(p_deposit_id uuid, p_admin_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dep public.deposit_requests%ROWTYPE;
  v_treasury uuid;
  v_user_avail uuid;
  v_journal_id uuid;
BEGIN
  SELECT * INTO v_dep FROM public.deposit_requests WHERE id = p_deposit_id FOR UPDATE;
  IF v_dep.id IS NULL THEN RAISE EXCEPTION 'Deposit request not found'; END IF;
  IF v_dep.status <> 'PENDING' THEN RAISE EXCEPTION 'Deposit is already %', v_dep.status; END IF;

  v_treasury := public.get_ledger_account_id(NULL, 'PLATFORM_TREASURY');
  v_user_avail := public.get_ledger_account_id(v_dep.user_id, 'USER_AVAILABLE');

  v_journal_id := public.post_ledger_transfer(
    v_treasury,
    v_user_avail,
    v_dep.amount,
    'DEPOSIT_APPROVAL',
    'deposit_requests',
    v_dep.id,
    format('Approved deposit #%s', v_dep.id),
    p_admin_id,
    'deposit_approve_' || v_dep.id::text
  );

  UPDATE public.deposit_requests
  SET status = 'APPROVED',
      reviewed_by = p_admin_id,
      reviewed_at = now(),
      journal_id = v_journal_id
  WHERE id = v_dep.id;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_type, target_id, before_state, after_state, reason)
  VALUES (p_admin_id, 'ADMIN', 'APPROVE_DEPOSIT', 'deposit_requests', v_dep.id::text,
    jsonb_build_object('status', 'PENDING'),
    jsonb_build_object('status', 'APPROVED', 'amount', v_dep.amount, 'journal_id', v_journal_id),
    'Manual deposit verified and approved');

  RETURN v_journal_id;
END;
$$;

-- 2. Request Withdrawal (atomically reserves USER_AVAILABLE -> USER_PENDING_WITHDRAWAL)
CREATE OR REPLACE FUNCTION public.request_withdrawal(p_user_id uuid, p_amount numeric)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_fee numeric(18,6);
  v_net numeric(18,6);
  v_req_id uuid := gen_random_uuid();
  v_user_avail uuid;
  v_user_pend uuid;
  v_journal_id uuid;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF v_profile.id IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF v_profile.status <> 'ACTIVE' THEN RAISE EXCEPTION 'Account is suspended'; END IF;
  IF v_profile.withdrawal_address IS NULL OR trim(v_profile.withdrawal_address) = '' THEN
    RAISE EXCEPTION 'Please bind a withdrawal address before requesting a withdrawal';
  END IF;

  SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;
  IF p_amount < v_settings.withdrawal_min_usd OR p_amount > v_settings.withdrawal_max_usd THEN
    RAISE EXCEPTION 'Withdrawal amount must be between % and %', v_settings.withdrawal_min_usd, v_settings.withdrawal_max_usd;
  END IF;

  v_fee := round(p_amount * (v_settings.withdrawal_fee_pct / 100.0), 6);
  v_net := p_amount - v_fee;
  IF v_net <= 0 THEN RAISE EXCEPTION 'Net withdrawal amount must be positive'; END IF;

  v_user_avail := public.get_ledger_account_id(p_user_id, 'USER_AVAILABLE');
  v_user_pend := public.get_ledger_account_id(p_user_id, 'USER_PENDING_WITHDRAWAL');

  v_journal_id := public.post_ledger_transfer(
    v_user_avail,
    v_user_pend,
    p_amount,
    'WITHDRAWAL_RESERVE',
    'withdrawal_requests',
    v_req_id,
    format('Reserved withdrawal #%s', v_req_id),
    p_user_id,
    'withdraw_reserve_' || v_req_id::text
  );

  INSERT INTO public.withdrawal_requests (
    id, user_id, amount, fee_amount, net_amount, destination_address, status, reserve_journal_id
  ) VALUES (
    v_req_id, p_user_id, p_amount, v_fee, v_net, v_profile.withdrawal_address, 'PENDING', v_journal_id
  );

  RETURN v_req_id;
END;
$$;

-- 3. Reject or Cancel Withdrawal (restores USER_PENDING_WITHDRAWAL -> USER_AVAILABLE)
CREATE OR REPLACE FUNCTION public.release_withdrawal(
  p_withdrawal_id uuid,
  p_actor_id uuid,
  p_actor_role text,
  p_new_status text,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wd public.withdrawal_requests%ROWTYPE;
  v_user_avail uuid;
  v_user_pend uuid;
  v_journal_id uuid;
BEGIN
  IF p_new_status NOT IN ('REJECTED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Invalid release status';
  END IF;

  SELECT * INTO v_wd FROM public.withdrawal_requests WHERE id = p_withdrawal_id FOR UPDATE;
  IF v_wd.id IS NULL THEN RAISE EXCEPTION 'Withdrawal request not found'; END IF;
  IF v_wd.status NOT IN ('PENDING', 'APPROVED') THEN
    RAISE EXCEPTION 'Cannot release withdrawal in status %', v_wd.status;
  END IF;

  v_user_pend := public.get_ledger_account_id(v_wd.user_id, 'USER_PENDING_WITHDRAWAL');
  v_user_avail := public.get_ledger_account_id(v_wd.user_id, 'USER_AVAILABLE');

  v_journal_id := public.post_ledger_transfer(
    v_user_pend,
    v_user_avail,
    v_wd.amount,
    'WITHDRAWAL_RELEASE',
    'withdrawal_requests',
    v_wd.id,
    format('Released withdrawal #%s (%s)', v_wd.id, p_new_status),
    p_actor_id,
    'withdraw_release_' || v_wd.id::text
  );

  UPDATE public.withdrawal_requests
  SET status = p_new_status,
      rejection_reason = p_reason,
      reviewed_by = p_actor_id,
      reviewed_at = now(),
      complete_journal_id = v_journal_id
  WHERE id = v_wd.id;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_type, target_id, before_state, after_state, reason)
  VALUES (p_actor_id, p_actor_role, 'RELEASE_WITHDRAWAL', 'withdrawal_requests', v_wd.id::text,
    jsonb_build_object('status', v_wd.status),
    jsonb_build_object('status', p_new_status, 'journal_id', v_journal_id),
    p_reason);

  RETURN v_journal_id;
END;
$$;

-- 4. Complete / Mark Paid Withdrawal (debits USER_PENDING_WITHDRAWAL -> PLATFORM_TREASURY)
CREATE OR REPLACE FUNCTION public.complete_withdrawal(
  p_withdrawal_id uuid,
  p_admin_id uuid,
  p_external_reference text,
  p_admin_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wd public.withdrawal_requests%ROWTYPE;
  v_user_pend uuid;
  v_treasury uuid;
  v_journal_id uuid;
BEGIN
  SELECT * INTO v_wd FROM public.withdrawal_requests WHERE id = p_withdrawal_id FOR UPDATE;
  IF v_wd.id IS NULL THEN RAISE EXCEPTION 'Withdrawal request not found'; END IF;
  IF v_wd.status NOT IN ('PENDING', 'APPROVED') THEN
    RAISE EXCEPTION 'Withdrawal cannot be marked paid from status %', v_wd.status;
  END IF;

  v_user_pend := public.get_ledger_account_id(v_wd.user_id, 'USER_PENDING_WITHDRAWAL');
  v_treasury := public.get_ledger_account_id(NULL, 'PLATFORM_TREASURY');

  v_journal_id := public.post_ledger_transfer(
    v_user_pend,
    v_treasury,
    v_wd.amount,
    'WITHDRAWAL_COMPLETE',
    'withdrawal_requests',
    v_wd.id,
    format('Paid withdrawal #%s (Ref: %s)', v_wd.id, p_external_reference),
    p_admin_id,
    'withdraw_complete_' || v_wd.id::text
  );

  UPDATE public.withdrawal_requests
  SET status = 'PAID',
      external_reference = p_external_reference,
      admin_notes = p_admin_notes,
      reviewed_by = p_admin_id,
      reviewed_at = now(),
      complete_journal_id = v_journal_id
  WHERE id = v_wd.id;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_type, target_id, before_state, after_state, reason)
  VALUES (p_admin_id, 'ADMIN', 'COMPLETE_WITHDRAWAL', 'withdrawal_requests', v_wd.id::text,
    jsonb_build_object('status', v_wd.status),
    jsonb_build_object('status', 'PAID', 'external_reference', p_external_reference, 'journal_id', v_journal_id),
    COALESCE(p_admin_notes, 'External payout completed'));

  RETURN v_journal_id;
END;
$$;

-- 5. Purchase Staking Coins (atomic debit USER_AVAILABLE -> USER_STAKING_COST)
CREATE OR REPLACE FUNCTION public.purchase_staking(p_user_id uuid, p_usd_amount numeric)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_coin_qty numeric(18,8);
  v_holding_id uuid := gen_random_uuid();
  v_user_avail uuid;
  v_user_staking uuid;
  v_journal_id uuid;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF v_profile.status <> 'ACTIVE' THEN RAISE EXCEPTION 'Account is suspended'; END IF;

  SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;
  IF p_usd_amount < v_settings.staking_min_usd OR p_usd_amount > v_settings.staking_max_usd THEN
    RAISE EXCEPTION 'Staking amount must be between % and %', v_settings.staking_min_usd, v_settings.staking_max_usd;
  END IF;

  v_coin_qty := round(p_usd_amount / v_settings.coin_price_usd, 8);
  IF v_coin_qty <= 0 THEN RAISE EXCEPTION 'Calculated coin quantity must be positive'; END IF;

  v_user_avail := public.get_ledger_account_id(p_user_id, 'USER_AVAILABLE');
  v_user_staking := public.get_ledger_account_id(p_user_id, 'USER_STAKING_COST');

  v_journal_id := public.post_ledger_transfer(
    v_user_avail,
    v_user_staking,
    p_usd_amount,
    'STAKING_PURCHASE',
    'staking_holdings',
    v_holding_id,
    format('Staked %s %s at $%s', v_coin_qty, v_settings.coin_symbol, v_settings.coin_price_usd),
    p_user_id,
    'staking_' || v_holding_id::text
  );

  INSERT INTO public.staking_holdings (
    id, user_id, usd_amount, coin_quantity, purchase_price_usd, status, journal_id
  ) VALUES (
    v_holding_id, p_user_id, p_usd_amount, v_coin_qty, v_settings.coin_price_usd, 'ACTIVE', v_journal_id
  );

  RETURN v_holding_id;
END;
$$;

-- 6. Create Investment & Credit 3-Level Referral Commissions atomically
CREATE OR REPLACE FUNCTION public.create_investment(p_user_id uuid, p_plan_id uuid, p_amount numeric)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_plan public.investment_plans%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_inv_id uuid := gen_random_uuid();
  v_user_avail uuid;
  v_user_locked uuid;
  v_lock_journal uuid;
  v_sponsor_id uuid;
  v_level integer := 1;
  v_pct numeric(5,2);
  v_comm_amt numeric(18,6);
  v_exp_ref uuid;
  v_ben_avail uuid;
  v_comm_journal uuid;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF v_profile.status <> 'ACTIVE' THEN RAISE EXCEPTION 'Account is suspended'; END IF;

  SELECT * INTO v_plan FROM public.investment_plans WHERE id = p_plan_id AND is_active = true;
  IF v_plan.id IS NULL THEN RAISE EXCEPTION 'Investment plan is not available'; END IF;

  IF p_amount < v_plan.min_amount OR p_amount > v_plan.max_amount THEN
    RAISE EXCEPTION 'Amount must be between % and %', v_plan.min_amount, v_plan.max_amount;
  END IF;

  SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;

  v_user_avail := public.get_ledger_account_id(p_user_id, 'USER_AVAILABLE');
  v_user_locked := public.get_ledger_account_id(p_user_id, 'USER_LOCKED_INVESTMENT');

  v_lock_journal := public.post_ledger_transfer(
    v_user_avail,
    v_user_locked,
    p_amount,
    'INVESTMENT_LOCK',
    'investments',
    v_inv_id,
    format('Locked principal in %s (%s days)', v_plan.name, v_plan.duration_days),
    p_user_id,
    'invest_lock_' || v_inv_id::text
  );

  INSERT INTO public.investments (
    id, user_id, plan_id, plan_name, principal_amount, daily_return_pct, duration_days,
    status, start_at, end_at, lock_journal_id
  ) VALUES (
    v_inv_id, p_user_id, v_plan.id, v_plan.name, p_amount, v_plan.daily_return_pct, v_plan.duration_days,
    'ACTIVE', now(), now() + make_interval(days => v_plan.duration_days), v_lock_journal
  );

  -- Credit up to 3 levels of referral commissions
  v_exp_ref := public.get_ledger_account_id(NULL, 'PLATFORM_EXPENSE_REFERRAL');
  v_sponsor_id := v_profile.sponsor_id;

  WHILE v_sponsor_id IS NOT NULL AND v_level <= 3 LOOP
    v_pct := CASE v_level
      WHEN 1 THEN v_settings.referral_l1_pct
      WHEN 2 THEN v_settings.referral_l2_pct
      WHEN 3 THEN v_settings.referral_l3_pct
    END;

    IF v_pct > 0 THEN
      v_comm_amt := round(p_amount * (v_pct / 100.0), 6);
      IF v_comm_amt > 0 THEN
        v_ben_avail := public.get_ledger_account_id(v_sponsor_id, 'USER_AVAILABLE');
        v_comm_journal := public.post_ledger_transfer(
          v_exp_ref,
          v_ben_avail,
          v_comm_amt,
          'REFERRAL_COMMISSION',
          'investments',
          v_inv_id,
          format('Level %s referral commission from investment #%s', v_level, v_inv_id),
          p_user_id,
          format('ref_comm_%s_l%s', v_inv_id, v_level)
        );

        INSERT INTO public.referral_commissions (
          beneficiary_id, source_user_id, investment_id, level, rate_pct, base_amount, commission_amount, status, journal_id
        ) VALUES (
          v_sponsor_id, p_user_id, v_inv_id, v_level, v_pct, p_amount, v_comm_amt, 'CREDITED', v_comm_journal
        );
      END IF;
    END IF;

    SELECT sponsor_id INTO v_sponsor_id FROM public.profiles WHERE id = v_sponsor_id;
    v_level := v_level + 1;
  END LOOP;

  RETURN v_inv_id;
END;
$$;

-- 7. Daily Earnings Accrual (idempotent per investment + accrual_date)
CREATE OR REPLACE FUNCTION public.accrue_daily_earnings(p_target_date date DEFAULT CURRENT_DATE)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv RECORD;
  v_settings public.platform_settings%ROWTYPE;
  v_exp_earn uuid;
  v_user_avail uuid;
  v_user_locked uuid;
  v_daily_amt numeric(18,6);
  v_earn_journal uuid;
  v_mat_journal uuid;
  v_count integer := 0;
  v_maturity_action text;
BEGIN
  SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;
  v_exp_earn := public.get_ledger_account_id(NULL, 'PLATFORM_EXPENSE_EARNINGS');
  v_maturity_action := COALESCE(v_settings.business_rules->>'maturity_principal_action', 'AUTO_RELEASE');

  FOR v_inv IN
    SELECT * FROM public.investments
    WHERE status = 'ACTIVE'
      AND days_accrued < duration_days
      AND (last_accrued_date IS NULL OR last_accrued_date < p_target_date)
    FOR UPDATE
  LOOP
    v_daily_amt := round(v_inv.principal_amount * (v_inv.daily_return_pct / 100.0), 6);
    v_user_avail := public.get_ledger_account_id(v_inv.user_id, 'USER_AVAILABLE');

    v_earn_journal := public.post_ledger_transfer(
      v_exp_earn,
      v_user_avail,
      v_daily_amt,
      'DAILY_EARNING',
      'investments',
      v_inv.id,
      format('Daily earning (%s) for %s', p_target_date, v_inv.plan_name),
      NULL,
      format('daily_earn_%s_%s', v_inv.id, p_target_date)
    );

    INSERT INTO public.investment_earnings (investment_id, user_id, accrual_date, amount, journal_id)
    VALUES (v_inv.id, v_inv.user_id, p_target_date, v_daily_amt, v_earn_journal)
    ON CONFLICT (investment_id, accrual_date) DO NOTHING;

    UPDATE public.investments
    SET days_accrued = days_accrued + 1,
        cumulative_earnings = cumulative_earnings + v_daily_amt,
        last_accrued_date = p_target_date
    WHERE id = v_inv.id;

    -- Check maturity
    IF v_inv.days_accrued + 1 >= v_inv.duration_days THEN
      IF v_maturity_action = 'AUTO_RELEASE' THEN
        v_user_locked := public.get_ledger_account_id(v_inv.user_id, 'USER_LOCKED_INVESTMENT');
        v_mat_journal := public.post_ledger_transfer(
          v_user_locked,
          v_user_avail,
          v_inv.principal_amount,
          'INVESTMENT_MATURITY',
          'investments',
          v_inv.id,
          format('Principal released on maturity for %s', v_inv.plan_name),
          NULL,
          format('invest_mature_%s', v_inv.id)
        );
      END IF;

      UPDATE public.investments
      SET status = 'COMPLETED',
          maturity_journal_id = v_mat_journal
      WHERE id = v_inv.id;
    END IF;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;
-- 0004_rls_policies.sql
-- Reversal RPC, Row Level Security (RLS) policies, and Storage bucket policies

-- Atomic Investment & Referral Commission Reversal RPC
CREATE OR REPLACE FUNCTION public.reverse_investment_and_commissions(
  p_investment_id uuid,
  p_admin_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.investments%ROWTYPE;
  v_comm RECORD;
  v_user_locked uuid;
  v_user_avail uuid;
  v_exp_ref uuid;
  v_ben_avail uuid;
  v_rev_journal uuid;
BEGIN
  SELECT * INTO v_inv FROM public.investments WHERE id = p_investment_id FOR UPDATE;
  IF v_inv.id IS NULL THEN RAISE EXCEPTION 'Investment not found'; END IF;
  IF v_inv.status IN ('CANCELLED', 'REJECTED') THEN
    RAISE EXCEPTION 'Investment is already %', v_inv.status;
  END IF;

  -- Return locked principal if still ACTIVE
  IF v_inv.status = 'ACTIVE' THEN
    v_user_locked := public.get_ledger_account_id(v_inv.user_id, 'USER_LOCKED_INVESTMENT');
    v_user_avail := public.get_ledger_account_id(v_inv.user_id, 'USER_AVAILABLE');

    PERFORM public.post_ledger_transfer(
      v_user_locked,
      v_user_avail,
      v_inv.principal_amount,
      'INVESTMENT_REVERSAL',
      'investments',
      v_inv.id,
      format('Reversed investment #%s: %s', v_inv.id, p_reason),
      p_admin_id,
      'invest_rev_' || v_inv.id::text
    );
  END IF;

  -- Reverse any credited referral commissions linked to this investment
  v_exp_ref := public.get_ledger_account_id(NULL, 'PLATFORM_EXPENSE_REFERRAL');
  FOR v_comm IN
    SELECT * FROM public.referral_commissions
    WHERE investment_id = v_inv.id AND status = 'CREDITED'
    FOR UPDATE
  LOOP
    v_ben_avail := public.get_ledger_account_id(v_comm.beneficiary_id, 'USER_AVAILABLE');
    v_rev_journal := public.post_ledger_transfer(
      v_ben_avail,
      v_exp_ref,
      v_comm.commission_amount,
      'REFERRAL_REVERSAL',
      'referral_commissions',
      v_comm.id,
      format('Reversed L%s referral commission for investment #%s', v_comm.level, v_inv.id),
      p_admin_id,
      'ref_rev_' || v_comm.id::text
    );

    UPDATE public.referral_commissions
    SET status = 'REVERSED',
        reversal_journal_id = v_rev_journal
    WHERE id = v_comm.id;
  END LOOP;

  UPDATE public.investments
  SET status = 'CANCELLED'
  WHERE id = v_inv.id;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_type, target_id, before_state, after_state, reason)
  VALUES (p_admin_id, 'ADMIN', 'REVERSE_INVESTMENT', 'investments', v_inv.id::text,
    jsonb_build_object('status', v_inv.status),
    jsonb_build_object('status', 'CANCELLED'),
    p_reason);
END;
$$;

-- Helper to check admin role safely
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'ADMIN'
      AND status = 'ACTIVE'
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_journals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staking_holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deposit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users read own profile or referred downlines"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR sponsor_id = auth.uid() OR public.is_admin());

-- Ledger policies (read-only for own accounts; mutations only via service_role / RPC)
CREATE POLICY "Users read own ledger accounts"
  ON public.ledger_accounts FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own ledger entries"
  ON public.ledger_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.ledger_accounts la
      WHERE la.id = ledger_entries.account_id
        AND (la.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "Users read journals for own entries"
  ON public.ledger_journals FOR SELECT
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1
      FROM public.ledger_entries le
      JOIN public.ledger_accounts la ON la.id = le.account_id
      WHERE le.journal_id = ledger_journals.id AND la.user_id = auth.uid()
    )
  );

-- Config & Plans (readable by authenticated users)
CREATE POLICY "Authenticated read platform settings"
  ON public.platform_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated read coin price history"
  ON public.coin_price_history FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated read active plans or admin all"
  ON public.investment_plans FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_admin());

-- Financial records (read-only for owner or admin)
CREATE POLICY "Users read own staking holdings"
  ON public.staking_holdings FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own investments"
  ON public.investments FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own investment earnings"
  ON public.investment_earnings FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own referral commissions"
  ON public.referral_commissions FOR SELECT
  USING (beneficiary_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own deposits"
  ON public.deposit_requests FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own withdrawals"
  ON public.withdrawal_requests FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Only admins read audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());

-- Storage bucket for deposit proofs (private)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'deposit-proofs',
  'deposit-proofs',
  false,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users upload own deposit proofs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'deposit-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users and admins read deposit proofs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'deposit-proofs'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );
-- 0005_seed_defaults.sql
-- Default platform settings, initial coin price history, and starter investment plans

INSERT INTO public.platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.coin_price_history (price_usd, reason)
SELECT 1.250000, 'Initial platform coin price configuration'
WHERE NOT EXISTS (SELECT 1 FROM public.coin_price_history);

INSERT INTO public.investment_plans (name, description, duration_days, daily_return_pct, min_amount, max_amount, is_active)
SELECT * FROM (VALUES
  ('Starter Yield 15D', 'Short-term fixed-duration centralized yield plan with daily accrual.', 15, 1.2000, 50.00, 5000.00, true),
  ('Growth Capital 30D', 'Balanced 30-day locked principal plan with competitive daily returns.', 30, 1.8000, 250.00, 25000.00, true),
  ('Premier Vault 60D', 'Extended 60-day institutional-tier centralized investment plan.', 60, 2.5000, 1000.00, 100000.00, true)
) AS v(name, description, duration_days, daily_return_pct, min_amount, max_amount, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.investment_plans);
