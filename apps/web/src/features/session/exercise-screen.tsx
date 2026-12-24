'use client';

import type { SessionItemDto } from '@treino/contracts';
import { useState } from 'react';
import { ExerciseImage } from '@/components/exercise-image';
import { Badge, Button, Card, EmptyState, Spinner } from '@/components/ui';
import { formatPerformanceSet, formatShortDate } from '@/lib/format';
import { useWakeLock } from './hooks';
import { exercisePath, goTo } from './navigation';
import { RestTimerBar, useRestTimer } from './rest-timer';
import { placeholderReps, suggestedLoad, visibleSets } from './session-logic';
import { Motivation, SessionHeader } from './session-screen';
import { SetRow } from './set-row';
import { useSessionStore } from './store';
import { useActiveSession } from './use-active-session';

export function targetText(item: Pick<SessionItemDto, 'target'>) {
  const t = item.target;
  switch (t.type) {
    case 'REPS_RANGE':
      return `${t.sets} × ${t.min}–${t.max} reps`;
    case 'NEAR_FAILURE':
      return `${t.sets} × até 1–2 da falha`;
    case 'TIME_RANGE':
      return `${t.sets} × ${t.min}–${t.max} s`;
  }
}

function LastTime({ item, awaitingHistory }: { item: SessionItemDto; awaitingHistory?: boolean }) {
  const last = item.lastPerformance;
  if (!last) {
    return (
      <p className="text-sm text-muted">
        {awaitingHistory
          ? 'A última vez aparece aqui quando a conexão voltar'
          : 'Primeira vez fazendo este exercício'}
      </p>
    );
  }
  return (
    <div>
      <p className="text-sm text-muted">Última vez ({formatShortDate(last.date)})</p>
      <p className="tabular mt-1 font-semibold">
        {last.sets.map((s) => formatPerformanceSet(s, item.exercise.loadType)).join(' · ')}
      </p>
    </div>
  );
}

export function FullscreenImage({
  item,
  onClose,
}: {
  item: { exercise: Pick<SessionItemDto['exercise'], 'name' | 'imagePath'> };
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(false);
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black"
      role="dialog"
      aria-label={item.exercise.name}
    >
      <div className="safe-top flex items-center justify-between px-4">
        <span className="text-sm text-muted">
          {zoom ? 'Toque para reduzir' : 'Toque para ampliar'}
        </span>
        <button className="h-12 w-12 text-3xl" onClick={onClose} aria-label="Fechar">
          ×
        </button>
      </div>
      <div className="flex-1 overflow-auto" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
        <button
          className="block"
          style={{ width: zoom ? '200%' : '100%', height: zoom ? '200%' : '100%' }}
          onClick={() => setZoom((z) => !z)}
        >
          <ExerciseImage
            src={item.exercise.imagePath}
            alt={item.exercise.name}
            className="h-full w-full bg-black"
          />
        </button>
      </div>
    </div>
  );
}

export function ExerciseScreen({ exerciseLogId }: { exerciseLogId: string }) {
  useWakeLock();
  const { session, loading } = useActiveSession();
  const { updateSet, toggleSet, addSet, removeLastSet, setStatus } = useSessionStore();
  const startRest = useRestTimer((s) => s.start);
  const [fullscreen, setFullscreen] = useState(false);

  if (loading) return <Spinner />;
  const index = session?.items.findIndex((i) => i.exerciseLogId === exerciseLogId) ?? -1;
  if (!session || index < 0) {
    return (
      <EmptyState>
        <p>Exercício não encontrado.</p>
        <button
          onClick={() => goTo('/treino', { replace: true })}
          className="mt-4 inline-block text-accent underline"
        >
          Voltar ao treino
        </button>
      </EmptyState>
    );
  }

  const item = session.items[index]!;
  const prev = session.items[index - 1];
  const next = session.items[index + 1];
  const done = session.items.filter((i) => i.status === 'DONE').length;
  const rows = visibleSets(item);
  const extraSets = Math.max(0, ...item.sets.map((s) => s.setNumber)) > item.target.sets;

  const go = (target?: SessionItemDto) =>
    goTo(target ? exercisePath(target.exerciseLogId) : '/treino', { replace: true });

  function nextPending(): SessionItemDto | undefined {
    const items = session!.items;
    for (let k = 1; k < items.length; k++) {
      const cand = items[(index + k) % items.length]!;
      if (cand.status === 'PENDING') return cand;
    }
    return undefined;
  }

  return (
    <>
      <SessionHeader
        title={session.workoutName}
        startedAt={session.startedAt}
        done={done}
        total={session.items.length}
      />
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 pb-48 pt-3">
        <Motivation />
        <button
          onClick={() => setFullscreen(true)}
          aria-label="Ver imagem em tela cheia"
          className="block"
        >
          <ExerciseImage
            src={item.exercise.imagePath}
            alt={item.exercise.name}
            priority
            sizes="(max-width: 512px) 100vw, 512px"
            className="aspect-[3/2] w-full rounded-3xl"
          />
        </button>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold">{item.exercise.name}</h2>
            {item.progressionHint === 'INCREASE_LOAD' && <Badge>Subir carga</Badge>}
            {item.progressionHint === 'INCREASE_TIME_OR_LOAD' && (
              <Badge>Aumentar tempo / carga</Badge>
            )}
            {item.status === 'SKIPPED' && <Badge tone="warn">pulado</Badge>}
          </div>
          <p className="mt-1 text-muted">{item.exercise.cue}</p>
          <p className="mt-2 font-semibold">
            {targetText(item)}{' '}
            <span className="font-normal text-muted">· descanso {item.target.restSeconds} s</span>
          </p>
        </div>

        <Card>
          <LastTime item={item} awaitingHistory={session.awaitingHistory} />
        </Card>

        <div className="flex flex-col gap-2">
          {rows.map((set) => (
            <SetRow
              key={set.setNumber}
              item={item}
              set={set}
              suggestedLoad={suggestedLoad(item, set.setNumber)}
              placeholder={placeholderReps(item, set.setNumber)}
              onChange={(patch) => updateSet(item.exerciseLogId, set.setNumber, patch)}
              onComplete={(completed, patch) => {
                if (Object.keys(patch).length) updateSet(item.exerciseLogId, set.setNumber, patch);
                toggleSet(item.exerciseLogId, set.setNumber, completed);
                if (completed) startRest(item.target.restSeconds);
              }}
            />
          ))}
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => addSet(item.exerciseLogId)}>
              + série extra
            </Button>
            {extraSets && (
              <Button variant="ghost" onClick={() => removeLastSet(item.exerciseLogId)}>
                − remover extra
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" disabled={!prev} onClick={() => go(prev)}>
            ‹ Anterior
          </Button>
          <Button variant="secondary" disabled={!next} onClick={() => go(next)}>
            Próximo ›
          </Button>
        </div>
        <Button
          variant="ghost"
          className="text-warn"
          onClick={() => {
            setStatus(item.exerciseLogId, 'SKIPPED');
            go(nextPending());
          }}
        >
          Pular exercício
        </Button>
      </main>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg px-4 pt-2">
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          <RestTimerBar />
          <Button
            block
            onClick={() => {
              setStatus(item.exerciseLogId, 'DONE');
              go(nextPending());
            }}
          >
            Concluir exercício
          </Button>
        </div>
      </div>

      {fullscreen && <FullscreenImage item={item} onClose={() => setFullscreen(false)} />}
    </>
  );
}
