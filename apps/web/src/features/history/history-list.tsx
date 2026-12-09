'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { HistoryResponse } from '@treino/contracts';
import Link from 'next/link';
import { Badge, Button, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDuration, formatLongDate } from '@/lib/format';

export function HistoryList() {
  const q = useInfiniteQuery({
    queryKey: ['history'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api.get<HistoryResponse>(
        `/sessions?limit=20${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextCursor,
  });

  if (q.isPending) return <Spinner />;
  if (q.isError)
    return (
      <ErrorState message="Não foi possível carregar o histórico." onRetry={() => q.refetch()} />
    );

  const items = q.data.pages.flatMap((p) => p.items);
  if (items.length === 0) return <EmptyState>Nenhum treino registrado ainda.</EmptyState>;

  return (
    <div className="px-4 pt-4">
      <ul className="flex flex-col gap-2">
        {items.map((it) =>
          it.kind === 'session' ? (
            <li key={`s-${it.id}`}>
              <Link
                href={`/historico/${it.id}`}
                className="flex items-center gap-3 rounded-3xl border border-border bg-surface p-4 active:bg-surface-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm capitalize text-muted">{formatLongDate(it.finishedAt)}</p>
                  <p className="truncate text-lg font-semibold">{it.workoutName}</p>
                </div>
                <div className="text-right text-sm text-muted">
                  <p>{formatDuration(it.durationSeconds)}</p>
                  <p>
                    {it.exercisesDone}/{it.exerciseCount} exercícios
                  </p>
                </div>
              </Link>
            </li>
          ) : (
            <li
              key={`k-${it.id}`}
              className="flex items-center gap-3 rounded-3xl border border-dashed border-border p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm capitalize text-muted">{formatLongDate(it.skippedAt)}</p>
                <p className="truncate text-lg text-muted">{it.workoutName}</p>
              </div>
              <Badge tone="warn">pulado</Badge>
            </li>
          ),
        )}
      </ul>
      {q.hasNextPage && (
        <Button
          variant="secondary"
          block
          className="mt-4"
          disabled={q.isFetchingNextPage}
          onClick={() => q.fetchNextPage()}
        >
          {q.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </Button>
      )}
    </div>
  );
}
