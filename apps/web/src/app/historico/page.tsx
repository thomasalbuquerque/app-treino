import { AppShell } from '@/components/bottom-nav';
import { PageHeader } from '@/components/ui';
import { HistoryList } from '@/features/history/history-list';

export default function HistoryPage() {
  return (
    <AppShell>
      <PageHeader title="Histórico" />
      <HistoryList />
    </AppShell>
  );
}
