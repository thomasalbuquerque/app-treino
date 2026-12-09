'use client';

import { useQueryClient } from '@tanstack/react-query';
import type { AuthResponse } from '@treino/contracts';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui';
import { ApiError, apiRequest } from '@/lib/api';
import { getOutbox } from '@/lib/outbox';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    params.get('expirada')
      ? 'Sua sessão expirou. Entre novamente — nada do treino foi perdido.'
      : null,
  );
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
        retryAuth: false,
      });
      qc.clear();
      void getOutbox().flush(); // resume queued writes, if any
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiError && err.isNetwork)
        setError('Sem conexão. Tente de novo quando a internet voltar.');
      else if (err instanceof ApiError && err.status === 429) setError(err.message);
      else setError('Email ou senha incorretos');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-muted">Email</span>
        <input
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-lg outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-muted">Senha</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-lg outline-none focus:border-accent"
        />
      </label>
      {error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" block disabled={loading}>
        {loading ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  );
}
