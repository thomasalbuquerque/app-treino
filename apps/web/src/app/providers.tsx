'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, onAuthRequired } from '@/lib/api';
import { getOutbox } from '@/lib/outbox';
import { wireOutboxToSessionStore } from '@/features/session/store';

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            // Queries fall back to IndexedDB by themselves, so they must run offline too.
            networkMode: 'always',
            refetchOnReconnect: true,
            refetchOnWindowFocus: true,
            retry: (count, err) =>
              !(err instanceof ApiError) || err.isNetwork ? count < 2 : false,
          },
        },
      }),
  );

  useEffect(() => {
    const outbox = getOutbox();
    wireOutboxToSessionStore();

    // Retry the queue when connectivity or visibility changes (iOS may freeze the PWA).
    const flush = () => void outbox.flush();
    const onVisible = () => document.visibilityState === 'visible' && flush();
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', onVisible);
    flush();

    // When the queue drains, server state may have changed (finish/skip): refresh queries.
    let prevPending = outbox.getStatus().pending;
    const unsubscribe = outbox.subscribe((s) => {
      if (prevPending > 0 && s.pending === 0) void client.invalidateQueries();
      prevPending = s.pending;
    });

    // Session can't be renewed: go to login, keeping the queue and the local session.
    const offAuth = onAuthRequired(() => {
      if (!window.location.pathname.startsWith('/login')) router.replace('/login?expirada=1');
    });

    return () => {
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe();
      offAuth();
    };
  }, [client, router]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
