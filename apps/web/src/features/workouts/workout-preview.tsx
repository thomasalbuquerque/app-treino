'use client';

import { formatTarget, type WorkoutTemplateDto } from '@treino/contracts';
import { useEffect, useRef } from 'react';
import { ExerciseImage } from '@/components/exercise-image';
import { Button } from '@/components/ui';

/**
 * Full-screen sheet listing a workout's exercises, so the user can look at a sequence without
 * starting it. `onStart` is optional: when given, a "Começar este treino" button is shown.
 */
export function WorkoutPreview({
  workout,
  onClose,
  onStart,
  starting,
}: {
  workout: WorkoutTemplateDto;
  onClose: () => void;
  onStart?: () => void;
  starting?: boolean;
}) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const items = [...workout.items].sort((a, b) => a.position - b.position);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Exercícios de ${workout.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-bg"
    >
      <header className="safe-top border-b border-border/60 px-4 pb-3">
        <div className="mx-auto flex min-h-12 max-w-lg items-center gap-2">
          <button
            onClick={onClose}
            className="-ml-2 flex h-12 w-12 items-center justify-center text-2xl"
            aria-label="Fechar"
          >
            ✕
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold">{workout.name}</h2>
            <p className="text-xs text-muted">
              {items.length} exercícios · ~{workout.estimatedMinutes} min
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <ol className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-4">
          {items.map((it, i) => (
            <li
              key={it.id}
              className="flex items-start gap-3 rounded-3xl border border-border bg-surface p-3"
            >
              <ExerciseImage
                src={it.exercise.imagePath}
                alt={it.exercise.name}
                sizes="80px"
                className="h-16 w-16 shrink-0 rounded-2xl"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  <span className="text-muted">{i + 1}.</span> {it.exercise.name}
                </p>
                <p className="text-sm text-muted">
                  {formatTarget(it.target)} · descanso {it.target.restSeconds} s
                </p>
                {it.exercise.cue && <p className="mt-1 text-sm text-muted/80">{it.exercise.cue}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="safe-bottom border-t border-border bg-bg/95 px-4 pt-3">
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          {onStart && (
            <Button size="lg" block disabled={starting} onClick={onStart}>
              {starting ? 'Iniciando…' : 'Começar este treino'}
            </Button>
          )}
          <Button variant={onStart ? 'ghost' : 'secondary'} block onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
}
