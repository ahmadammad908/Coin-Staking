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
