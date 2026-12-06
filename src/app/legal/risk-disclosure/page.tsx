import Link from 'next/link';

export default function RiskDisclosurePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <Link href="/login" className="text-sm font-medium text-emerald-700 hover:underline">&larr; Back</Link>
      <h1 className="text-2xl font-bold text-slate-900">Risk Disclosure</h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        Centralized investment plans and platform coin staking carry financial risk. Past daily return configurations do not guarantee future performance. Platform coin valuations are set by platform administrators and are not backed by external liquidity pools or public exchanges. Only allocate funds you can afford to lock for the selected plan duration.
      </p>
    </main>
  );
}
