import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <Link href="/login" className="text-sm font-medium text-emerald-700 hover:underline">&larr; Back</Link>
      <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        We collect only the account details necessary to operate your centralized financial ledger (full name, email address, referral attribution, payout address, and uploaded deposit verification proofs). Uploaded proofs are stored in private, access-controlled storage and are visible only to you and authorized platform administrators.
      </p>
    </main>
  );
}
