'use client';

import {
  formatTarget,
  SPLIT_LABELS,
  type AutoOverview,
  type AutoWorkoutDto,
} from '@treino/contracts';
import { ExerciseImage } from '@/components/exercise-image';
import { Button, Card } from '@/components/ui';
import { formatDaysAgo } from '@/lib/format';

/** Today's recommended workout in Auto mode: the full sequence and a single "play" button. */
export function AutoTodayCard({
  auto,
  completedToday,
  starting,
  error,
  onStart,
}: {
  auto: AutoOverview;
  completedToday: boolean;
  starting: boolean;
  error: string | null;
  onStart: (workout: AutoWorkoutDto) => void;
}) {
  const workout = auto.workouts.find((w) => w.category === auto.recommended)!;
  const items = [...workout.items].sort((a, b) => a.position - b.position);

  return (
    <Card>
      <p className="text-sm uppercase tracking-wide text-muted">
        {completedToday ? 'Próximo treino' : 'Treino de hoje'} · recomendado
      </p>
      <h2 className="mt-1 text-3xl font-bold">{SPLIT_LABELS[workout.category]}</h2>
      <p className="mt-1 text-muted">
        {items.length} exercícios · ~{workout.estimatedMinutes} min
      </p>
      {auto.allResting && (
        <p className="mt-3 rounded-2xl bg-warn/10 px-3 py-2 text-sm text-warn">
          Todos os grupos treinaram hoje ou ontem. Um dia de descanso também é uma boa ideia.
        </p>
      )}

      <ol className="mt-4 flex flex-col gap-2" aria-label="Sequência recomendada">
        {items.map((it, i) => (
          <li key={it.id} className="flex items-center gap-3">
            <ExerciseImage
              src={it.exercise.imagePath}
              alt=""
              sizes="48px"
              className="h-12 w-12 shrink-0 rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                <span className="text-muted">{i + 1}.</span> {it.exercise.name}
              </p>
              <p className="text-sm text-muted">
                {formatTarget(it.target)} · {it.exercise.muscleGroup}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <Button
        size="lg"
        block
        className="mt-4"
        disabled={starting || items.length === 0}
        onClick={() => onStart(workout)}
      >
        {starting ? 'Iniciando…' : '▶ Começar treino'}
      </Button>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </Card>
  );
}

/** When each category was last trained; resting ones (today/yesterday) are flagged. */
export function AutoCategoryStatus({
  auto,
  onPreview,
}: {
  auto: AutoOverview;
  onPreview: (workout: AutoWorkoutDto) => void;
}) {
  return (
    <section aria-label="Último treino de cada grupo">
      <p className="mb-2 text-sm text-muted">Último treino de cada grupo · toque para ver</p>
      <div className="grid grid-cols-3 gap-2">
        {auto.categories.map((c) => {
          const workout = auto.workouts.find((w) => w.category === c.category)!;
          const isNext = c.category === auto.recommended;
          return (
            <button
              key={c.category}
              type="button"
              onClick={() => onPreview(workout)}
              className={`flex min-h-16 flex-col items-start justify-center rounded-2xl border px-3 py-2 text-left active:bg-surface-2 ${
                isNext ? 'border-accent bg-accent/15' : 'border-border'
              }`}
            >
              <span className={`font-semibold ${isNext ? 'text-accent' : ''}`}>
                {SPLIT_LABELS[c.category]}
              </span>
              <span className="text-xs text-muted">{formatDaysAgo(c.daysAgo)}</span>
              {c.resting && <span className="text-xs text-warn">descansando</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
