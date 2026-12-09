'use client';

import { useEffect, useState } from 'react';
import { useSessionStore } from './store';

/** Restores the local session (IndexedDB) and reconciles it with the server once. */
export function useActiveSession() {
  const session = useSessionStore((s) => s.session);
  const hydrated = useSessionStore((s) => s.hydrated);
  const reconcile = useSessionStore((s) => s.reconcile);
  const [reconciled, setReconciled] = useState(false);

  useEffect(() => {
    let alive = true;
    void reconcile().finally(() => alive && setReconciled(true));
    return () => {
      alive = false;
    };
  }, [reconcile]);

  const active = session?.status === 'IN_PROGRESS' ? session : null;
  return { session: active, loading: !hydrated || (!active && !reconciled) };
}
