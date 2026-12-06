import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export async function getPlatformSettings() {
  const admin = createAdminClient();
  const { data } = await admin.from('platform_settings').select('*').eq('id', 1).single();
  return data;
}

export async function getUserDashboardData(userId: string) {
  const admin = createAdminClient();

  const [
    settingsRes,
    accountsRes,
    stakingRes,
    investmentsRes,
    earningsRes,
    commissionsRes,
    depositsRes,
    withdrawalsRes,
    reconcileRes,
  ] = await Promise.all([
    admin.from('platform_settings').select('*').eq('id', 1).single(),
    admin.from('ledger_accounts').select('account_type, balance').eq('user_id', userId),
    admin.from('staking_holdings').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    admin.from('investments').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    admin.from('investment_earnings').select('*').eq('user_id', userId).order('accrual_date', { ascending: false }),
    admin
      .from('referral_commissions')
      .select('*, source_user:profiles!referral_commissions_source_user_id_fkey(full_name, email)')
      .eq('beneficiary_id', userId)
      .order('created_at', { ascending: false }),
    admin.from('deposit_requests').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    admin.from('withdrawal_requests').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    admin.rpc('reconcile_user_balances', { p_user_id: userId }),
  ]);

  const settings = settingsRes.data;
  const coinPrice = Number(settings?.coin_price_usd ?? 1.25);

  const accountMap: Record<string, number> = {};
  for (const acc of accountsRes.data ?? []) {
    accountMap[acc.account_type] = Number(acc.balance ?? 0);
  }

  const stakingHoldings = stakingRes.data ?? [];
  const totalStakingCoins = stakingHoldings
    .filter((s) => s.status === 'ACTIVE')
    .reduce((sum, s) => sum + Number(s.coin_quantity), 0);
  const totalStakingOriginalCost = stakingHoldings
    .filter((s) => s.status === 'ACTIVE')
    .reduce((sum, s) => sum + Number(s.usd_amount), 0);
  const currentStakingValue = totalStakingCoins * coinPrice;

  const investments = investmentsRes.data ?? [];
  const activeInvestedAmount = investments
    .filter((i) => i.status === 'ACTIVE')
    .reduce((sum, i) => sum + Number(i.principal_amount), 0);

  const earnings = earningsRes.data ?? [];
  const investmentEarningsTotal = earnings.reduce((sum, e) => sum + Number(e.amount), 0);

  const commissions = commissionsRes.data ?? [];
  const referralEarningsTotal = commissions
    .filter((c) => c.status === 'CREDITED')
    .reduce((sum, c) => sum + Number(c.commission_amount), 0);

  const deposits = depositsRes.data ?? [];
  const totalApprovedDeposits = deposits
    .filter((d) => d.status === 'APPROVED')
    .reduce((sum, d) => sum + Number(d.amount), 0);

  const withdrawals = withdrawalsRes.data ?? [];
  const totalPaidWithdrawals = withdrawals
    .filter((w) => w.status === 'PAID')
    .reduce((sum, w) => sum + Number(w.amount), 0);

  const reconciliationRows = (reconcileRes.data ?? []) as Array<{
    account_type: string;
    cached_balance: number;
    computed_balance: number;
    is_reconciled: boolean;
  }>;

  return {
    settings,
    coinPrice,
    balances: {
      available: accountMap['USER_AVAILABLE'] ?? 0,
      lockedInvestment: accountMap['USER_LOCKED_INVESTMENT'] ?? 0,
      pendingWithdrawal: accountMap['USER_PENDING_WITHDRAWAL'] ?? 0,
      stakingCost: accountMap['USER_STAKING_COST'] ?? 0,
    },
    totals: {
      totalApprovedDeposits,
      totalPaidWithdrawals,
      totalStakingCoins,
      totalStakingOriginalCost,
      currentStakingValue,
      activeInvestedAmount,
      investmentEarningsTotal,
      referralEarningsTotal,
      combinedEarningsTotal: investmentEarningsTotal + referralEarningsTotal,
    },
    stakingHoldings,
    investments,
    earnings,
    commissions,
    deposits,
    withdrawals,
    reconciliationRows,
  };
}
