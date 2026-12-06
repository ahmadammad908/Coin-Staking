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
