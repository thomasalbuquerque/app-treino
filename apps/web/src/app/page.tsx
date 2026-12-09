import { AppShell } from '@/components/bottom-nav';
import { PageHeader } from '@/components/ui';
import { HomeScreen } from '@/features/home/home-screen';

export default function HomePage() {
  return (
    <AppShell>
      <PageHeader title="Hoje" />
      <div className="pt-4">
        <HomeScreen />
      </div>
    </AppShell>
  );
}
