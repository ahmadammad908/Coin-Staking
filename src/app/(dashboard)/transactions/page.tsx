import { requireUser } from '@/lib/auth/guards';
import { getUserDashboardData } from '@/lib/queries/user';
import { TransactionsClient, type UnifiedTransaction } from '@/components/dashboard/TransactionsClient';

export default async function TransactionsPage() {
  const { userId } = await requireUser();
  const data = await getUserDashboardData(userId);
  const symbol = data.settings?.coin_symbol ?? 'AXC';

  const items: UnifiedTransaction[] = [
    ...data.deposits.map((d) => ({
      id: d.id,
      category: 'DEPOSIT' as const,
      title: 'Manual Deposit',
      amount: Number(d.amount),
      status: d.status,
      created_at: d.created_at,
      details: d.rejection_reason ? `Rejected: ${d.rejection_reason}` : d.network_label,
    })),
    ...data.withdrawals.map((w) => ({
      id: w.id,
      category: 'WITHDRAWAL' as const,
      title: 'Manual Withdrawal',
      amount: Number(w.amount),
      status: w.status,
      created_at: w.created_at,
      details: w.external_reference
        ? `Ref: ${w.external_reference}`
        : w.rejection_reason ?? `To: ${w.destination_address}`,
    })),
    ...data.stakingHoldings.map((s) => ({
      id: s.id,
      category: 'STAKING' as const,
      title: `Staking (${symbol})`,
      amount: Number(s.usd_amount),
      status: s.status,
      created_at: s.created_at,
      details: `${Number(s.coin_quantity).toFixed(4)} ${symbol} @ $${Number(s.purchase_price_usd).toFixed(4)}`,
    })),
    ...data.investments.map((i) => ({
      id: i.id,
      category: 'INVESTMENT' as const,
      title: `Investment: ${i.plan_name}`,
      amount: Number(i.principal_amount),
      status: i.status,
      created_at: i.created_at,
      details: `${Number(i.daily_return_pct)}%/day for ${i.duration_days} days`,
    })),
    ...data.earnings.map((e) => ({
      id: e.id,
      category: 'EARNING' as const,
      title: 'Daily Plan Earning',
      amount: Number(e.amount),
      status: 'CREDITED',
      created_at: e.created_at,
      details: `Accrual date: ${e.accrual_date}`,
    })),
    ...data.commissions.map((c) => ({
      id: c.id,
      category: 'COMMISSION' as const,
      title: `Level ${c.level} Referral Commission`,
      amount: Number(c.commission_amount),
      status: c.status,
      created_at: c.created_at,
      details: `${Number(c.rate_pct)}% on $${Number(c.base_amount).toFixed(2)}`,
    })),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return <TransactionsClient items={items} />;
}
