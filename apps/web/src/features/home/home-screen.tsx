'use client';

import type { HomeResponse } from '@treino/contracts';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Badge, Button, Card, ErrorState, Spinner } from '@/components/ui';
import { useSessionStore } from '@/features/session/store';
import { SyncIndicator } from '@/features/session/sync-indicator';
import { ApiError } from '@/lib/api';
import { idb, KEYS } from '@/lib/idb';
import { cacheOfflineShell } from '@/lib/offline-shell';
import { getOutbox } from '@/lib/outbox';
import { uuid } from '@/lib/uuid';
import { useNow } from '@/features/session/hooks';
import { WorkoutPreview } from '@/features/workouts/workout-preview';
import { AutoCategoryStatus, AutoTodayCard } from './auto-mode';
import { homeKey, useHome, usePlans } from './queries';
import { useStartWorkout } from './use-start-workout';

const STALE_SESSION_MS = 12 * 3600_000;

function skipOptimistic(home: HomeResponse): HomeResponse {
  const n = home.sequence.length;
  const nextPos = (home.nextWorkout.position + 1) % n;
  const next = home.sequence[nextPos]!;
  return {
    ...home,
    nextWorkout: {
      ...home.nextWorkout,
      templateId: next.templateId,
      code: next.code,
      name: next.name,
      position: nextPos,
    },
    sequence: home.sequence.map((w) => ({ ...w, isNext: w.position === nextPos })),
  };
}

export function HomeScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const home = useHome();
  const plans = usePlans();
  const { startWorkout, starting, error: startError } = useStartWorkout();
  const session = useSessionStore((s) => s.session);
  const hydrated = useSessionStore((s) => s.hydrated);
  const reconcile = useSessionStore((s) => s.reconcile);
  const finish = useSessionStore((s) => s.finish);
  const discard = useSessionStore((s) => s.discard);

  const [confirmSkip, setConfirmSkip] = useState(false);
  const [chooser, setChooser] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [staleDismissed, setStaleDismissed] = useState(false);
  const [staleError, setStaleError] = useState<string | null>(null);
  const now = useNow(60_000);

  useEffect(() => {
    void reconcile();
  }, [reconcile]);

  // Logged in from here on, so the app pages can be saved for offline use.
  useEffect(cacheOfflineShell, []);

  if (home.isPending || !hydrated) return <Spinner />;
  if (home.isError) {
    return (
      <ErrorState message="Não foi possível carregar seu treino." onRetry={() => home.refetch()} />
    );
  }

  const h = home.data;
  const next = h.nextWorkout;
  const local = session?.status === 'IN_PROGRESS' ? session : null;
  const inProgress = local
    ? {
        id: local.id,
        workoutName: local.workoutName,
        startedAt: local.startedAt,
        doneCount: local.items.filter((i) => i.status === 'DONE').length,
        totalCount: local.items.length,
      }
    : h.inProgressSession;
  const isStale = inProgress && now - new Date(inProgress.startedAt).getTime() > STALE_SESSION_MS;
  const auto = h.mode === 'AUTO' ? h.auto : null;
  const previewWorkout = previewId
    ? (auto?.workouts.find((w) => w.id === previewId) ??
      plans.data?.plans.flatMap((p) => p.workouts).find((w) => w.id === previewId))
    : undefined;
  const calendarDiffers = h.calendarWorkoutToday && h.calendarWorkoutToday.code !== next.code;
  const restingTemplates = new Set(
    auto?.workouts
      .filter((w) => auto.categories.find((c) => c.category === w.category)?.resting)
      .map((w) => w.id),
  );

  async function doSkip() {
    setConfirmSkip(false);
    const optimistic = skipOptimistic(h);
    qc.setQueryData(homeKey, optimistic);
    await idb.set(KEYS.homeCache, optimistic);
    await getOutbox().enqueue({
      kind: 'skip',
      method: 'POST',
      path: '/program/skip',
      body: { id: uuid() },
    });
  }

  async function finishStale() {
    try {
      const r = await finish({ home: h, plans: plans.data?.plans });
      if (r.home) qc.setQueryData(homeKey, r.home);
      router.push('/treino/resumo');
    } catch (e) {
      setStaleError(e instanceof ApiError ? e.message : 'Não foi possível finalizar');
    }
  }

  return (
    <div className="flex flex-col gap-4 px-4">
      <p className="text-sm text-muted">
        {auto ? 'Modo Auto · o treino é montado a partir do seu histórico' : h.activePlan.name}
      </p>
      <SyncIndicator long hideWhenSaved className="text-sm" />

      {h.completedToday && !inProgress && (
        <Card className="border-accent/40 bg-accent/10">
          <p className="text-lg font-bold text-accent">Treino de hoje concluído ✓</p>
          <p className="text-muted">{h.completedToday.workoutName}</p>
        </Card>
      )}

      {inProgress ? (
        <Card className="border-accent/50">
          <p className="text-sm uppercase tracking-wide text-muted">Treino em andamento</p>
          <h2 className="mt-1 text-2xl font-bold">{inProgress.workoutName}</h2>
          <p className="mt-1 text-muted">
            {inProgress.doneCount}/{inProgress.totalCount} exercícios
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full bg-accent"
              style={{
                width: `${(inProgress.doneCount / Math.max(1, inProgress.totalCount)) * 100}%`,
              }}
            />
          </div>
          <Link href="/treino" className="mt-4 block">
            <Button size="lg" block>
              Continuar treino
            </Button>
          </Link>
        </Card>
      ) : auto ? (
        <AutoTodayCard
          auto={auto}
          completedToday={Boolean(h.completedToday)}
          starting={starting}
          error={startError}
          onStart={(w) => void startWorkout(w.id)}
        />
      ) : (
        <Card>
          <p className="text-sm uppercase tracking-wide text-muted">
            {h.completedToday ? 'Próximo treino' : 'Próximo treino'}
          </p>
          <h2 className="mt-1 text-3xl font-bold">{next.name}</h2>
          <p className="mt-1 text-muted">
            {next.exerciseCount} exercícios · ~{next.estimatedMinutes} min
          </p>
          <Button
            size="lg"
            block
            className="mt-4"
            disabled={starting}
            onClick={() => startWorkout(next.templateId)}
          >
            {starting ? 'Iniciando…' : 'Começar treino'}
          </Button>
          <Button
            variant="secondary"
            block
            className="mt-2"
            onClick={() => setPreviewId(next.templateId)}
          >
            Ver exercícios
          </Button>
          {startError && <p className="mt-2 text-sm text-danger">{startError}</p>}
        </Card>
      )}

      {!auto && !inProgress && (calendarDiffers || h.isCalendarRestDay) && (
        <p className="rounded-2xl bg-surface px-4 py-3 text-sm text-muted">
          {h.isCalendarRestDay
            ? 'Hoje é dia de descanso pelo calendário.'
            : `Pelo calendário, hoje seria ${h.calendarWorkoutToday!.name}.`}
        </p>
      )}

      {auto && <AutoCategoryStatus auto={auto} onPreview={(w) => setPreviewId(w.id)} />}

      {!auto && (
        <section aria-label="Sequência do plano">
          <p className="mb-2 text-sm text-muted">Sequência · toque para ver os exercícios</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {h.sequence.map((w) => (
              <button
                key={w.code}
                type="button"
                onClick={() => setPreviewId(w.templateId)}
                className={`min-h-10 shrink-0 rounded-full border px-3 py-1.5 text-sm active:bg-surface-2 ${
                  w.isNext
                    ? 'border-accent bg-accent/15 font-semibold text-accent'
                    : 'border-border text-muted'
                }`}
              >
                {w.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {!inProgress && (
        <div className={`grid gap-3 ${auto ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <Button variant="secondary" onClick={() => setChooser(true)}>
            Escolher outro treino
          </Button>
          {!auto && (
            <Button variant="secondary" onClick={() => setConfirmSkip(true)}>
              Pular este treino
            </Button>
          )}
        </div>
      )}

      {h.lastSession && (
        <p className="text-sm text-muted">
          Último treino: <Badge tone="muted">{h.lastSession.workoutName}</Badge>
        </p>
      )}

      {previewId && !previewWorkout && plans.isPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg">
          <Spinner />
        </div>
      )}
      {previewId && !previewWorkout && plans.isError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg">
          <ErrorState
            message="Não foi possível carregar os exercícios."
            onRetry={() => plans.refetch()}
          />
          <Button variant="ghost" className="absolute bottom-8" onClick={() => setPreviewId(null)}>
            Fechar
          </Button>
        </div>
      )}
      {previewWorkout && (
        <WorkoutPreview
          workout={previewWorkout}
          onClose={() => setPreviewId(null)}
          starting={starting}
          onStart={
            inProgress
              ? undefined
              : () => {
                  setPreviewId(null);
                  void startWorkout(previewWorkout.id);
                }
          }
        />
      )}

      <ConfirmDialog
        open={confirmSkip}
        title={`Pular ${next.name}?`}
        description="O próximo da sequência passa a ser o seguinte. O pulo fica registrado no histórico."
        confirmLabel="Pular treino"
        onConfirm={doSkip}
        onCancel={() => setConfirmSkip(false)}
      />

      {chooser && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/60"
          onClick={() => setChooser(false)}
        >
          <div
            role="dialog"
            aria-label="Escolher outro treino"
            className="safe-bottom w-full rounded-t-3xl border-t border-border bg-surface p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-3 text-lg font-bold">Escolher outro treino</h2>
            <ul className="flex flex-col gap-2">
              {h.sequence.map((w) => (
                <li key={w.code}>
                  <Button
                    variant={w.isNext ? 'primary' : 'secondary'}
                    block
                    disabled={starting}
                    onClick={() => {
                      setChooser(false);
                      void startWorkout(w.templateId);
                    }}
                  >
                    {w.name}
                    {w.isNext ? (auto ? ' (recomendado)' : ' (próximo)') : ''}
                    {restingTemplates.has(w.templateId) ? ' · descansando' : ''}
                  </Button>
                </li>
              ))}
            </ul>
            <Button variant="ghost" block className="mt-3" onClick={() => setChooser(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(isStale && !staleDismissed && local)}
        title="Treino em andamento"
        description={
          <>
            Você tem um treino em andamento desde ontem. Finalizar ou descartar?
            {staleError && <span className="mt-2 block text-danger">{staleError}</span>}
          </>
        }
        confirmLabel="Finalizar"
        onConfirm={finishStale}
        extra={
          <Button
            variant="danger"
            block
            onClick={async () => {
              await discard();
              setStaleDismissed(true);
              void qc.invalidateQueries({ queryKey: homeKey });
            }}
          >
            Descartar
          </Button>
        }
        cancelLabel="Continuar depois"
        onCancel={() => setStaleDismissed(true)}
      />
    </div>
  );
}
