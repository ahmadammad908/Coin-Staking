import React from 'react';
import { requireUser } from '@/lib/auth/guards';
import { getPlatformSettings } from '@/lib/queries/user';
import { DashboardShell } from '@/components/dashboard/DashboardShell';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  const settings = await getPlatformSettings();

  return (
    <DashboardShell
      profile={profile}
      platformName={settings?.platform_name ?? 'ApexYield Capital'}
      announcement={settings?.announcement_banner}
      maintenanceMode={Boolean(settings?.maintenance_mode)}
      maintenanceNotice={settings?.maintenance_notice}
    >
      {children}
    </DashboardShell>
  );
}
