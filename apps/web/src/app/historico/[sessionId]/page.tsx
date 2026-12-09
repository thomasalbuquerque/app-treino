import { AppShell } from '@/components/bottom-nav';
import { PageHeader } from '@/components/ui';
import { SessionDetail } from '@/features/history/session-detail';

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return (
    <AppShell>
      <PageHeader title="Treino" back="/historico" />
      <SessionDetail sessionId={sessionId} />
    </AppShell>
  );
}
