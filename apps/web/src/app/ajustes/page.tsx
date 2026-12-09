import { AppShell } from '@/components/bottom-nav';
import { PageHeader } from '@/components/ui';
import { SettingsScreen } from '@/features/settings/settings-screen';

export default function SettingsPage() {
  return (
    <AppShell>
      <PageHeader title="Ajustes" />
      <SettingsScreen />
    </AppShell>
  );
}
