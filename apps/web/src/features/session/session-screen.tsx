'use client';

import { formatTarget } from '@treino/contracts';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ExerciseImage } from '@/components/exercise-image';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { homeKey, useHome, usePlans } from '@/features/home/queries';
import { ApiError } from '@/lib/api';
import { formatClock } from '@/lib/format';
import { useNow, useWakeLock } from './hooks';
import { exercisePath, goTo } from './navigation';
import { hasCompletedSet } from './session-logic';
import { useSessionStore } from './store';
import { SyncIndicator } from './sync-indicator';
import { useActiveSession } from './use-active-session';

export const MOTIVATION =
  'É melhor um treino curto mas feito quase todo dia, do que um treino perfeito feito de vez em quando.';

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'pendente', cls: 'text-muted' },
  DONE: { label: 'feito ✓', cls: 'text-accent' },
  SKIPPED: { label: 'pulado', cls: 'text-warn' },
};

export function SessionHeader({
  title,
  startedAt,
  done,
  total,
}: {
  title: string;
  startedAt: string;
  done: number;
  total: number;
}) {
  const now = useNow();
  return (
    <header className="safe-top sticky top-0 z-20 border-b border-border/60 bg-bg px-4 pb-2">
      <div className="flex min-h-12 items-center gap-2">
        <Link
          href="/"
          className="-ml-2 flex h-12 w-12 items-center justify-center text-2xl"
          aria-label="Início"
        >
          ‹
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h1 className="truncate text-lg font-bold leading-tight">{title}</h1>
            <p
              className="tabular shrink-0 text-sm text-muted"
              aria-label={`${done} de ${total} exercícios`}
            >
              {done}/{total}
            </p>
          </div>
          <SyncIndicator className="truncate text-xs" />
        </div>
        <p
          className="tabular shrink-0 text-2xl font-bold text-accent"
          role="timer"
          aria-label="Tempo de treino"
        >
          {formatClock((now - new Date(startedAt).getTime()) / 1000)}
        </p>
      </div>
    </header>
  );
}

/** Right below the stopwatch, but scrolls away with the page to leave room for the sets. */
export function Motivation() {
  return <p className="text-xs leading-snug text-muted">{MOTIVATION}</p>;
}

export function SessionScreen() {
  useWakeLock();
  const router = useRouter();
  const qc = useQueryClient();
  const { session, loading } = useActiveSession();
  const home = useHome();
  const plans = usePlans();
  const finish = useSessionStore((s) => s.finish);
  const discard = useSessionStore((s) => s.discard);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <Spinner />;
  if (!session) {
    return (
      <EmptyState>
        <p>Nenhum treino em andamento.</p>
        <Link href="/" className="mt-4 inline-block text-accent underline">
          Voltar ao início
        </Link>
      </EmptyState>
    );
  }

  const done = session.items.filter((i) => i.status === 'DONE').length;
  const notDone = session.items.filter((i) => !hasCompletedSet(i)).length;

  async function doFinish() {
    setConfirmFinish(false);
    try {
      const r = await finish({ home: home.data, plans: plans.data?.plans });
      if (r.home) qc.setQueryData(homeKey, r.home);
      goTo('/treino/resumo', { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível finalizar o treino');
    }
  }

  return (
    <>
      <SessionHeader
        title={session.workoutName}
        startedAt={session.startedAt}
        done={done}
        total={session.items.length}
      />
      <main className="mx-auto max-w-lg px-4 pb-40 pt-3">
        <Motivation />
        <ul className="mt-3 flex flex-col gap-3">
          {session.items.map((item) => {
            const st = STATUS[item.status]!;
            const sets = item.sets.filter((s) => s.completed).length;
            return (
              <li key={item.exerciseLogId}>
                <a
                  href={exercisePath(item.exerciseLogId)}
                  onClick={(e) => {
                    e.preventDefault();
                    goTo(exercisePath(item.exerciseLogId));
                  }}
                  className="flex items-center gap-3 rounded-3xl border border-border bg-surface p-3 active:bg-surface-2"
                >
                  <ExerciseImage
                    src={item.exercise.imagePath}
                    alt={item.exercise.name}
                    sizes="80px"
                    className="h-16 w-16 shrink-0 rounded-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{item.exercise.name}</p>
                    <p className="text-sm text-muted">{formatTarget(item.target)}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className={st.cls}>{st.label}</p>
                    {sets > 0 && item.status !== 'DONE' && (
                      <p className="text-muted">{sets} séries</p>
                    )}
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
        <Button
          variant="ghost"
          block
          className="mt-6 text-danger"
          onClick={() => setConfirmDiscard(true)}
        >
          Descartar treino
        </Button>
      </main>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg px-4 pt-3">
        <div className="mx-auto max-w-lg">
          {error && <p className="mb-2 text-sm text-danger">{error}</p>}
          <Button
            size="lg"
            block
            onClick={() => {
              setError(null);
              if (notDone > 0) setConfirmFinish(true);
              else void doFinish();
            }}
          >
            Finalizar treino
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmFinish}
        title="Finalizar treino?"
        description={`${notDone} ${notDone === 1 ? 'exercício não foi feito e ficará' : 'exercícios não foram feitos e ficarão'} como pulados. Finalizar mesmo assim?`}
        confirmLabel="Finalizar mesmo assim"
        onConfirm={doFinish}
        onCancel={() => setConfirmFinish(false)}
      />
      <ConfirmDialog
        open={confirmDiscard}
        title="Descartar treino?"
        description="Tudo o que foi registrado neste treino será descartado e a sequência não avança."
        confirmLabel="Descartar"
        tone="danger"
        onConfirm={async () => {
          setConfirmDiscard(false);
          await discard();
          void qc.invalidateQueries({ queryKey: homeKey });
          router.replace('/');
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
    </>
  );
}
