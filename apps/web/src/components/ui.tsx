'use client';

import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-black active:bg-accent-strong font-semibold',
  secondary: 'bg-surface-2 text-text border border-border active:bg-border',
  ghost: 'bg-transparent text-muted active:bg-surface-2',
  danger: 'bg-danger/15 text-danger border border-danger/30 active:bg-danger/25',
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    block?: boolean;
    size?: 'md' | 'lg';
  }
>(function Button({ variant = 'primary', block, size = 'md', className = '', ...props }, ref) {
  return (
    <button
      ref={ref}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-base transition-colors disabled:opacity-40 ${
        size === 'lg' ? 'min-h-14 text-lg' : ''
      } ${variants[variant]} ${block ? 'w-full' : ''} ${className}`}
      {...props}
    />
  );
});

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl border border-border bg-surface p-4 ${className}`}>{children}</div>
  );
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center">
      <p className="text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Tentar de novo
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="py-12 text-center text-muted">{children}</div>;
}

export function PageHeader({
  title,
  back,
  right,
  children,
}: {
  title: string;
  back?: string;
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="safe-top sticky top-0 z-20 border-b border-border/60 bg-bg/90 px-4 pb-3 backdrop-blur">
      <div className="flex min-h-12 items-center gap-2">
        {back && (
          <Link
            href={back}
            className="-ml-2 flex h-12 w-12 items-center justify-center text-2xl"
            aria-label="Voltar"
          >
            ‹
          </Link>
        )}
        <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>
        {right}
      </div>
      {children}
    </header>
  );
}

export function Badge({
  children,
  tone = 'accent',
}: {
  children: ReactNode;
  tone?: 'accent' | 'warn' | 'muted';
}) {
  const tones = {
    accent: 'bg-accent/15 text-accent border-accent/30',
    warn: 'bg-warn/15 text-warn border-warn/30',
    muted: 'bg-surface-2 text-muted border-border',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
