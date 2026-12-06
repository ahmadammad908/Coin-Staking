import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { WithdrawClient } from '@/components/dashboard/WithdrawClient';

export default async function WithdrawPage() {
  const { userId, profile } = await requireUser();
  const data = await getUserDashboardData(userId);
  const allowAddressUpdate = data.settings?.business_rules?.withdrawal_address_allow_update ?? true;

  return (
    <WithdrawClient
      availableBalance={data.balances.available}
      pendingReserve={data.balances.pendingWithdrawal}
      boundAddress={profile.withdrawal_address}
      allowAddressUpdate={Boolean(allowAddressUpdate)}
      minUsd={Number(data.settings?.withdrawal_min_usd ?? 10)}
      maxUsd={Number(data.settings?.withdrawal_max_usd ?? 50000)}
      feePct={Number(data.settings?.withdrawal_fee_pct ?? 1.5)}
      withdrawals={data.withdrawals}
    />
  );
}
