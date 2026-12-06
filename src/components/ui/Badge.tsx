import React from 'react';

type Tone = 'slate' | 'emerald' | 'amber' | 'rose' | 'indigo';

const TONE_MAP: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export function statusTone(status: string): Tone {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
    case 'APPROVED':
    case 'COMPLETED':
    case 'CREDITED':
    case 'PAID':
    case 'VERIFIED':
      return 'emerald';
    case 'PENDING':
      return 'amber';
    case 'REJECTED':
    case 'CANCELLED':
    case 'REVERSED':
    case 'SUSPENDED':
      return 'rose';
    default:
      return 'slate';
  }
}

export function Badge({ children, tone = 'slate' }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_MAP[tone]}`}>
      {children}
    </span>
  );
}
