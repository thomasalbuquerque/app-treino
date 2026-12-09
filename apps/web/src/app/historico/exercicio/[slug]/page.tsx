import { AppShell } from '@/components/bottom-nav';
import { PageHeader } from '@/components/ui';
import { ExerciseHistory } from '@/features/history/exercise-history';

export default async function ExerciseHistoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <AppShell>
      <PageHeader title="Exercício" back="/historico" />
      <ExerciseHistory slug={slug} />
    </AppShell>
  );
}
