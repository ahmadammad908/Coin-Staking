import Link from 'next/link';

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <Link href="/login" className="text-sm font-medium text-emerald-700 hover:underline">&larr; Back</Link>
      <h1 className="text-2xl font-bold text-slate-900">Terms of Service</h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        ApexYield Capital operates a centralized internal ledger and investment accounting platform. All balances, staking holdings, investment locks, daily accruals, and referral commissions are maintained off-chain within our PostgreSQL ledger. Platform coin prices are administrator-configured internal reference prices and do not represent live public exchange or blockchain market prices.
      </p>
      <p className="text-sm text-slate-600 leading-relaxed">
        Deposits and withdrawals are manually verified and processed by platform administrators. Users must bind a valid payout address before requesting withdrawals and must not engage in duplicate, self-referential, or fraudulent account activity.
      </p>
    </main>
  );
}
