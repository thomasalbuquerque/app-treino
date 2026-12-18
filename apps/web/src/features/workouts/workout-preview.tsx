'use client';

import { formatTarget, type WorkoutTemplateDto } from '@treino/contracts';
import { useEffect, useRef, useState } from 'react';
import { ExerciseImage } from '@/components/exercise-image';
import { Button } from '@/components/ui';
import { ExercisePreview } from './exercise-preview';

/**
 * Full-screen sheet listing a workout's exercises, so the user can look at a sequence without
 * starting it. Tapping an exercise opens a read-only copy of the in-workout exercise screen.
 * `onStart` is optional: when given, a "Começar este treino" button is shown on the list.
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
  const [selected, setSelected] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = selected === null ? onClose : () => setSelected(null);
  });
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [selected]);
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
  const current = selected === null ? undefined : items[selected];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Exercícios de ${workout.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-bg"
    >
      <header className="safe-top border-b border-border/60 px-4 pb-3">
        <div className="mx-auto flex min-h-12 max-w-lg items-center gap-2">
          {current ? (
            <button
              onClick={() => setSelected(null)}
              className="-ml-2 flex h-12 w-12 items-center justify-center text-2xl"
              aria-label="Voltar para a lista"
            >
              ‹
            </button>
          ) : (
            <button
              onClick={onClose}
              className="-ml-2 flex h-12 w-12 items-center justify-center text-2xl"
              aria-label="Fechar"
            >
              ✕
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold">{workout.name}</h2>
            <p className="text-xs text-muted">
              {items.length} exercícios · ~{workout.estimatedMinutes} min
            </p>
          </div>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {current ? (
          <ExercisePreview
            item={current}
            index={selected!}
            total={items.length}
            onPrev={selected! > 0 ? () => setSelected(selected! - 1) : undefined}
            onNext={selected! < items.length - 1 ? () => setSelected(selected! + 1) : undefined}
          />
        ) : (
          <ol className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-4">
            {items.map((it, i) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  className="flex w-full items-start gap-3 rounded-3xl border border-border bg-surface p-3 text-left active:bg-surface-2"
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
                    {it.exercise.cue && (
                      <p className="mt-1 text-sm text-muted/80">{it.exercise.cue}</p>
                    )}
                  </div>
                  <span className="self-center text-xl text-muted" aria-hidden>
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="safe-bottom border-t border-border bg-bg/95 px-4 pt-3">
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          {onStart && !current && (
            <Button size="lg" block disabled={starting} onClick={onStart}>
              {starting ? 'Iniciando…' : 'Começar este treino'}
            </Button>
          )}
          {current ? (
            <Button variant="secondary" block onClick={() => setSelected(null)}>
              Voltar para a lista
            </Button>
          ) : (
            <Button variant={onStart ? 'ghost' : 'secondary'} block onClick={onClose}>
              Fechar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
