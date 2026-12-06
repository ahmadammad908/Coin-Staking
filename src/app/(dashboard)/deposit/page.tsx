import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { DepositClient } from '@/components/dashboard/DepositClient';

export default async function DepositPage() {
  const { userId } = await requireUser();
  const data = await getUserDashboardData(userId);

  return (
    <DepositClient
      companyAddress={data.settings?.company_deposit_address ?? 'Not configured'}
      networkLabel={data.settings?.deposit_network_label ?? 'Centralized Manual Transfer'}
      minUsd={Number(data.settings?.deposit_min_usd ?? 10)}
      maxUsd={Number(data.settings?.deposit_max_usd ?? 250000)}
      deposits={data.deposits}
    />
  );
}
