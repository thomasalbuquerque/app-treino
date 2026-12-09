'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './ui';

/** Accessible bottom-sheet confirmation (no native dialogs, which are poor in iOS PWAs). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'primary',
  onConfirm,
  onCancel,
  extra,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
  extra?: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="safe-bottom w-full rounded-t-3xl border-t border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">{title}</h2>
        {description && <div className="mt-2 text-muted">{description}</div>}
        <div className="mt-5 flex flex-col gap-3">
          <Button
            ref={ref}
            variant={tone === 'danger' ? 'danger' : 'primary'}
            block
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
          {extra}
          <Button variant="secondary" block onClick={onCancel}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
