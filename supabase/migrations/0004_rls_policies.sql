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
