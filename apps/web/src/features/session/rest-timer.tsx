'use client';

import { create } from 'zustand';
import { Button } from '@/components/ui';
import { formatClock } from '@/lib/format';
import { useNow } from './hooks';

/** Visual rest countdown based on an absolute end time (survives navigation/background). */
interface RestTimerState {
  endsAt: number | null;
  total: number;
  start(seconds: number): void;
  add(seconds: number): void;
  stop(): void;
}

export const useRestTimer = create<RestTimerState>((set, get) => ({
  endsAt: null,
  total: 0,
  start: (seconds) => set({ endsAt: Date.now() + seconds * 1000, total: seconds }),
  add: (seconds) => {
    const { endsAt, total } = get();
    if (endsAt) set({ endsAt: endsAt + seconds * 1000, total: total + seconds });
  },
  stop: () => set({ endsAt: null, total: 0 }),
}));

export function RestTimerBar() {
  const { endsAt, total, add, stop } = useRestTimer();
  const now = useNow(250);
  if (!endsAt) return null;
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const done = left === 0;
  const pct = total > 0 ? Math.min(100, ((total - left) / total) * 100) : 100;

  return (
    <div
      role="timer"
      aria-live="polite"
      className={`overflow-hidden rounded-2xl border ${done ? 'border-accent bg-accent/15' : 'border-border bg-surface-2'}`}
    >
      <div className="flex items-center gap-2 py-1.5 pl-4 pr-1.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted">{done ? 'Descanso concluído' : 'Descanso'}</p>
          <p className={`tabular text-2xl font-bold leading-tight ${done ? 'text-accent' : ''}`}>
            {formatClock(left)}
          </p>
        </div>
        <Button
          variant="secondary"
          className="shrink-0 whitespace-nowrap"
          onClick={() => add(15)}
          aria-label="Mais 15 segundos"
        >
          +15 s
        </Button>
        <Button variant={done ? 'primary' : 'ghost'} className="shrink-0" onClick={stop}>
          {done ? 'OK' : 'Pular'}
        </Button>
      </div>
      <div className="h-1 bg-bg">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
