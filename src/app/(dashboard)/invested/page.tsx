import { requireUser } from '@/lib/auth/guards';
import { createAdminClient } from '@/lib/supabase/admin';
import { getUserDashboardData } from '@/lib/queries/user';
import { InvestedClient } from '@/components/dashboard/InvestedClient';

export default async function InvestedPage() {
  const { userId } = await requireUser();
  const admin = createAdminClient();
  const [data, plansRes] = await Promise.all([
    getUserDashboardData(userId),
    admin.from('investment_plans').select('*').eq('is_active', true).order('duration_days', { ascending: true }),
  ]);

  return (
    <InvestedClient
      availableBalance={data.balances.available}
      plans={plansRes.data ?? []}
      investments={data.investments}
    />
  );
}
