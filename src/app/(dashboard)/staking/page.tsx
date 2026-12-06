import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { StakingClient } from '@/components/dashboard/StakingClient';

export default async function StakingPage() {
  const { userId } = await requireUser();
  const data = await getUserDashboardData(userId);

  return (
    <StakingClient
      availableBalance={data.balances.available}
      coinSymbol={data.settings?.coin_symbol ?? 'AXC'}
      coinPrice={data.coinPrice}
      minUsd={Number(data.settings?.staking_min_usd ?? 10)}
      maxUsd={Number(data.settings?.staking_max_usd ?? 100000)}
      totalCoins={data.totals.totalStakingCoins}
      originalCost={data.totals.totalStakingOriginalCost}
      currentValue={data.totals.currentStakingValue}
      holdings={data.stakingHoldings}
    />
  );
}
