'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Card, EmptyState, Spinner } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { idb, KEYS } from '@/lib/idb';
import { summarize } from './session-logic';
import { SyncIndicator } from './sync-indicator';
import type { LocalSession } from './types';

export function SummaryScreen() {
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => {
    void idb.get<LocalSession>(KEYS.lastFinished).then((s) => setSession(s ?? null));
  }, []);

  if (session === undefined) return <Spinner />;
  if (!session) {
    return (
      <EmptyState>
        Nenhum treino finalizado recentemente.
        <Link href="/" className="mt-4 block text-accent underline">
          Voltar ao início
        </Link>
      </EmptyState>
    );
  }

  const s = summarize(session);
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-lg flex-col gap-4 px-4">
      <div className="pt-6 text-center">
        <div className="text-6xl" aria-hidden>
          🎉
        </div>
        <h1 className="mt-2 text-3xl font-bold">Treino concluído</h1>
        <p className="text-muted">{session.workoutName}</p>
        <SyncIndicator long className="mt-2 text-sm" />
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        <Card>
          <p className="tabular text-2xl font-bold">{formatDuration(s.durationSeconds)}</p>
          <p className="text-xs text-muted">duração</p>
        </Card>
        <Card>
          <p className="tabular text-2xl font-bold">
            {s.exercisesDone}/{s.exerciseCount}
          </p>
          <p className="text-xs text-muted">exercícios</p>
        </Card>
        <Card>
          <p className="tabular text-2xl font-bold">{s.totalSets}</p>
          <p className="text-xs text-muted">séries</p>
        </Card>
      </div>
      <Card>
        <h2 className="font-bold">Destaques de progressão</h2>
        {s.highlights.length === 0 ? (
          <p className="mt-1 text-sm text-muted">
            Sem recordes desta vez. Consistência também conta!
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {s.highlights.map((h) => (
              <li key={h.name} className="flex justify-between gap-3">
                <span>{h.name}</span>
                <span className="text-accent">{h.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="mt-auto pb-4">
        <Link href="/">
          <Button size="lg" block>
            Voltar ao início
          </Button>
        </Link>
      </div>
    </main>
  );
}
