'use client';

import { useEffect, useState } from 'react';
import { getOutbox, type OutboxStatus } from '@/lib/outbox';

const saved = { short: 'Salvo ✓', long: 'Tudo salvo e enviado ✓', cls: 'text-accent' };
const sending = {
  short: 'Salvo no aparelho, enviando…',
  long: 'Salvo no aparelho, enviando…',
  cls: 'text-muted',
};
const offline = {
  short: 'Sem conexão · salvo no aparelho',
  long: 'Salvo no aparelho. Será enviado quando a conexão voltar.',
  cls: 'text-warn',
};
const auth = {
  short: 'Entre novamente para enviar',
  long: 'Salvo no aparelho. Entre novamente para enviar.',
  cls: 'text-warn',
};
const conflict = {
  short: 'Outro treino está aberto',
  long: 'Salvo no aparelho. Há outro treino aberto em outro lugar: finalize ou descarte lá para este ser enviado.',
  cls: 'text-warn',
};

function describe({ state, pending }: OutboxStatus) {
  if (state === 'offline' || state === 'error') return offline;
  if (state === 'auth') return auth;
  if (state === 'conflict') return conflict;
  return pending > 0 || state === 'syncing' ? sending : saved;
}

/**
 * Discreet save status. Everything is written to the device first, so the text always says so.
 * `long` explains it in full; `hideWhenSaved` shows it only while something waits to be sent.
 */
export function SyncIndicator({
  long = false,
  hideWhenSaved = false,
  className = 'text-xs',
}: {
  long?: boolean;
  hideWhenSaved?: boolean;
  className?: string;
}) {
  const [status, setStatus] = useState<OutboxStatus>({ state: 'idle', pending: 0 });
  useEffect(() => {
    const unsub = getOutbox().subscribe(setStatus);
    return () => {
      unsub();
    };
  }, []);

  const s = describe(status);
  if (hideWhenSaved && s === saved) return null;
  return (
    <p role="status" aria-live="polite" className={`${className} ${s.cls}`}>
      {long ? s.long : s.short}
    </p>
  );
}
