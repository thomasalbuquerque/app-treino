'use client';

import { useQuery } from '@tanstack/react-query';
import type { ExerciseHistoryResponse, WorkoutTemplateItemDto } from '@treino/contracts';
import { useState } from 'react';
import { ExerciseImage } from '@/components/exercise-image';
import { Button, Card } from '@/components/ui';
import { FullscreenImage, targetText } from '@/features/session/exercise-screen';
import { SetRow } from '@/features/session/set-row';
import { api } from '@/lib/api';
import { formatPerformanceSet, formatShortDate } from '@/lib/format';

const noop = () => {};

/**
 * Read-only version of the in-workout exercise screen, opened from the workout preview.
 * Same picture, title, cue, target and set rows, but every input is locked.
 */
export function ExercisePreview({
  item,
  index,
  total,
  onPrev,
  onNext,
}: {
  item: WorkoutTemplateItemDto;
  index: number;
  total: number;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const [fullscreen, setFullscreen] = useState(false);
  const { exercise, target } = item;
  const history = useQuery({
    queryKey: ['exercise-history', exercise.slug, 'last'],
    queryFn: () =>
      api.get<ExerciseHistoryResponse>(
        `/exercises/${encodeURIComponent(exercise.slug)}/history?limit=1`,
      ),
    staleTime: 5 * 60_000,
  });
  const last = history.data?.entries[0];
  const placeholder = target.type === 'NEAR_FAILURE' ? null : target.min;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-4">
      <p
        role="note"
        className="rounded-2xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn"
      >
        👀 Somente leitura. Esta é uma prévia: para registrar cargas e repetições, inicie o treino.
      </p>

      <button
        onClick={() => setFullscreen(true)}
        aria-label="Ver imagem em tela cheia"
        className="block"
      >
        <ExerciseImage
          src={exercise.imagePath}
          alt={exercise.name}
          priority
          sizes="(max-width: 512px) 100vw, 512px"
          className="aspect-[3/2] w-full rounded-3xl"
        />
      </button>

      <div>
        <p className="text-sm text-muted">
          Exercício {index + 1} de {total}
        </p>
        <h2 className="text-2xl font-bold">{exercise.name}</h2>
        <p className="mt-1 text-muted">{exercise.cue}</p>
        <p className="mt-2 font-semibold">
          {targetText(item)}{' '}
          <span className="font-normal text-muted">· descanso {target.restSeconds} s</span>
        </p>
      </div>

      <Card>
        {history.isPending ? (
          <p className="text-sm text-muted">Carregando última vez…</p>
        ) : last ? (
          <div>
            <p className="text-sm text-muted">Última vez ({formatShortDate(last.date)})</p>
            <p className="tabular mt-1 font-semibold">
              {last.sets.map((s) => formatPerformanceSet(s, exercise.loadType)).join(' · ')}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted">
            {history.isError
              ? 'Sem conexão para ver a última vez.'
              : 'Primeira vez fazendo este exercício'}
          </p>
        )}
      </Card>

      <div className="flex flex-col gap-2" aria-label="Séries (somente leitura)">
        {Array.from({ length: target.sets }, (_, i) => i + 1).map((setNumber) => (
          <SetRow
            key={`${item.id}-${setNumber}`}
            item={item}
            readOnly
            set={{ setNumber, loadKg: null, reps: null, durationSeconds: null, completed: false }}
            suggestedLoad={last?.sets.find((s) => s.setNumber === setNumber)?.loadKg ?? null}
            placeholder={placeholder}
            onChange={noop}
            onComplete={noop}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={!onPrev} onClick={onPrev}>
          ‹ Anterior
        </Button>
        <Button variant="secondary" disabled={!onNext} onClick={onNext}>
          Próximo ›
        </Button>
      </div>

      {fullscreen && <FullscreenImage item={item} onClose={() => setFullscreen(false)} />}
    </div>
  );
}
