'use client';

import React, { useMemo, useState } from 'react';
import { formatDate, formatUsd } from '@/lib/format';
import { Badge, statusTone } from '@/components/ui/Badge';

export interface UnifiedTransaction {
  id: string;
  category: 'DEPOSIT' | 'WITHDRAWAL' | 'STAKING' | 'INVESTMENT' | 'EARNING' | 'COMMISSION';
  title: string;
  amount: number;
  status: string;
  created_at: string;
  details: string;
}

export function TransactionsClient({ items }: { items: UnifiedTransaction[] }) {
  const [category, setCategory] = useState<string>('ALL');
  const [status, setStatus] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(20);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (status !== 'ALL' && item.status.toUpperCase() !== status) return false;
      const ts = new Date(item.created_at).getTime();
      if (fromDate) {
        const fromTs = new Date(fromDate).getTime();
        if (ts < fromTs) return false;
      }
      if (toDate) {
        const toTs = new Date(toDate).getTime() + 86_400_000;
        if (ts > toTs) return false;
      }
      return true;
    });
  }, [items, category, status, fromDate, toDate]);

  const displayed = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Transaction History</h1>
        <p className="text-sm text-slate-500">
          Filterable record across Deposits, Withdrawals, Staking, Investments, Earnings, and Referral Commissions.
        </p>
      </div>

      {/* Filters */}
      <search>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="tx-type" className="block text-xs font-medium text-slate-500">
              Transaction Type
            </label>
            <select
              id="tx-type"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setVisibleCount(20);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="DEPOSIT">Deposits</option>
              <option value="WITHDRAWAL">Withdrawals</option>
              <option value="STAKING">Staking</option>
              <option value="INVESTMENT">Investments</option>
              <option value="EARNING">Daily Earnings</option>
              <option value="COMMISSION">Referral Commissions</option>
            </select>
          </div>

          <div>
            <label htmlFor="tx-status" className="block text-xs font-medium text-slate-500">
              Status
            </label>
            <select
              id="tx-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setVisibleCount(20);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="PAID">Paid</option>
              <option value="CREDITED">Credited</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REVERSED">Reversed</option>
            </select>
          </div>

          <div>
            <label htmlFor="tx-from" className="block text-xs font-medium text-slate-500">
              From Date
            </label>
            <input
              id="tx-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tx-to" className="block text-xs font-medium text-slate-500">
              To Date
            </label>
            <input
              id="tx-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </search>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        {displayed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No transactions match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayed.map((tx) => (
                  <tr key={`${tx.category}-${tx.id}`}>
                    <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">{formatDate(tx.created_at)}</td>
                    <td className="py-3 pr-4 font-medium text-slate-900">{tx.title}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{tx.details}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold">{formatUsd(tx.amount)}</td>
                    <td className="py-3">
                      <Badge tone={statusTone(tx.status)}>{tx.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > visibleCount && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 20)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Load More ({filtered.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
