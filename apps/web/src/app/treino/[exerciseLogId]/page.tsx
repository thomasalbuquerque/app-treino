import { ExerciseScreen } from '@/features/session/exercise-screen';

export default async function ExercisePage({
  params,
}: {
  params: Promise<{ exerciseLogId: string }>;
}) {
  const { exerciseLogId } = await params;
  return <ExerciseScreen exerciseLogId={exerciseLogId} />;
}
