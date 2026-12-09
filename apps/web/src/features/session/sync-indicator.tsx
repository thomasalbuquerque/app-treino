'use client';

import { useEffect, useState } from 'react';
import { getOutbox, type OutboxStatus } from '@/lib/outbox';

/** Discreet save status: "Salvo ✓" / "Salvando…" / "Sem conexão — será enviado depois". */
export function SyncIndicator() {
  const [status, setStatus] = useState<OutboxStatus>({ state: 'idle', pending: 0 });
  useEffect(() => {
    const unsub = getOutbox().subscribe(setStatus);
    return () => {
      unsub();
    };
  }, []);

  let text = 'Salvo ✓';
  let cls = 'text-accent';
  if (status.state === 'offline' || status.state === 'error') {
    text = 'Sem conexão — será enviado depois';
    cls = 'text-warn';
  } else if (status.state === 'auth') {
    text = 'Entre novamente para enviar';
    cls = 'text-warn';
  } else if (status.pending > 0 || status.state === 'syncing') {
    text = 'Salvando…';
    cls = 'text-muted';
  }
  return (
    <span role="status" aria-live="polite" className={`text-xs ${cls}`}>
      {text}
    </span>
  );
}
