import React from 'react';
import { requireUser } from '@/lib/auth/guards';
import { AdminShell } from '@/components/admin/AdminShell';
import { RestrictedAccessCard } from '@/components/ui/RestrictedAccess';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();

  if (profile.role !== 'ADMIN') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
        <RestrictedAccessCard showBackLink />
      </div>
    );
  }

  return <AdminShell adminEmail={profile.email}>{children}</AdminShell>;
}
