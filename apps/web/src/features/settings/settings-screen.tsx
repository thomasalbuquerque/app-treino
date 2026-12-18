'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { HomeResponse, WorkoutTemplateDto } from '@treino/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, Card, ErrorState, Spinner } from '@/components/ui';
import { homeKey, useHome, usePlans } from '@/features/home/queries';
import { useSessionStore } from '@/features/session/store';
import { WorkoutPreview } from '@/features/workouts/workout-preview';
import { ApiError, api, apiRequest } from '@/lib/api';
import { idb, KEYS } from '@/lib/idb';

export function SettingsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const home = useHome();
  const plans = usePlans();
  const session = useSessionStore((s) => s.session);
  const hydrate = useSessionStore((s) => s.hydrate);
  const [planCode, setPlanCode] = useState<string | null>(null);
  const [startPosition, setStartPosition] = useState(0);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<WorkoutTemplateDto | null>(null);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const switchPlan = useMutation({
    mutationFn: (body: { planCode: string; startPosition: number }) =>
      api.put<HomeResponse>('/program/plan', body),
    onSuccess: async (data) => {
      qc.setQueryData(homeKey, data);
      await idb.set(KEYS.homeCache, data);
      setPlanCode(null);
      setMessage({ ok: true, text: `Plano alterado. Próximo treino: ${data.nextWorkout.name}.` });
    },
    onError: (e) =>
      setMessage({
        ok: false,
        text:
          e instanceof ApiError && e.isNetwork
            ? 'Sem conexão. A troca de plano precisa de internet.'
            : e instanceof ApiError && e.status === 409
              ? 'Finalize ou descarte o treino em andamento antes de trocar de plano.'
              : 'Não foi possível trocar de plano.',
      }),
  });

  const logout = useMutation({
    mutationFn: () =>
      apiRequest<void>('/auth/logout', { method: 'POST', body: {}, retryAuth: false }),
    onSettled: () => {
      qc.clear();
      router.replace('/login');
    },
  });

  if (home.isPending || plans.isPending) return <Spinner />;
  if (home.isError || plans.isError) {
    return (
      <ErrorState message="Não foi possível carregar os ajustes." onRetry={() => home.refetch()} />
    );
  }

  const activeCode = home.data.activePlan.code;
  const selected = planCode ?? activeCode;
  const selectedPlan = plans.data.plans.find((p) => p.code === selected);
  const hasSession = session?.status === 'IN_PROGRESS' || Boolean(home.data.inProgressSession);

  return (
    <div className="flex flex-col gap-4 px-4 pt-4">
      <Card>
        <h2 className="text-lg font-bold">Plano</h2>
        <p className="mt-1 text-sm text-muted">Plano ativo: {home.data.activePlan.name}</p>
        <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Plano">
          {plans.data.plans.map((p) => (
            <button
              key={p.code}
              role="radio"
              aria-checked={selected === p.code}
              onClick={() => {
                setPlanCode(p.code);
                setStartPosition(0);
                setMessage(null);
              }}
              className={`min-h-14 rounded-2xl border px-4 text-left ${
                selected === p.code ? 'border-accent bg-accent/10' : 'border-border bg-surface-2'
              }`}
            >
              <span className="font-semibold">{p.name}</span>
              {p.code === activeCode && <span className="ml-2 text-sm text-accent">ativo</span>}
            </button>
          ))}
        </div>

        {selected !== activeCode && selectedPlan && (
          <div className="mt-4 flex flex-col gap-3">
            {!selectedPlan.isAuto && (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm text-muted">Começar por</span>
                <select
                  value={startPosition}
                  onChange={(e) => setStartPosition(Number(e.target.value))}
                  className="min-h-12 rounded-2xl border border-border bg-surface-2 px-4 text-base"
                >
                  {selectedPlan.workouts.map((w) => (
                    <option key={w.code} value={w.position}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {hasSession ? (
              <p className="rounded-2xl bg-warn/10 px-4 py-3 text-sm text-warn">
                Você tem um treino em andamento. Finalize ou descarte antes de trocar de plano.
              </p>
            ) : (
              <Button
                block
                disabled={switchPlan.isPending}
                onClick={() => switchPlan.mutate({ planCode: selected, startPosition })}
              >
                {switchPlan.isPending ? 'Trocando…' : 'Trocar para este plano'}
              </Button>
            )}
          </div>
        )}
        {message && (
          <p role="status" className={`mt-3 text-sm ${message.ok ? 'text-accent' : 'text-danger'}`}>
            {message.text}
          </p>
        )}
        <p className="mt-3 text-xs text-muted">O histórico é mantido ao trocar de plano.</p>
      </Card>

      {selectedPlan?.isAuto && (
        <Card>
          <h2 className="text-lg font-bold">Como funciona o modo Auto</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>
              Todo dia o app monta o treino a partir dos exercícios que você registrou nos últimos
              treinos, de qualquer plano.
            </li>
            <li>
              Segue Push → Pull → Legs: vem o grupo treinado há mais tempo. Um grupo treinado hoje
              ou ontem descansa (peito ontem = nada de tríceps hoje).
            </li>
            <li>
              As variações se alternam: em cada posição entra o exercício feito há mais tempo.
              Abdômen entra no fim quando não foi treinado ontem.
            </li>
            <li>Registre cada exercício durante o treino para a próxima recomendação acertar.</li>
          </ul>
        </Card>
      )}

      {selectedPlan && !selectedPlan.isAuto && (
        <Card>
          <h2 className="text-lg font-bold">Sequência · {selectedPlan.name}</h2>
          <p className="mt-1 text-sm text-muted">Toque num treino para ver os exercícios.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {[...selectedPlan.workouts]
              .sort((a, b) => a.position - b.position)
              .map((w) => (
                <li key={w.code}>
                  <button
                    type="button"
                    onClick={() => setPreview(w)}
                    className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-border bg-surface-2 px-4 text-left active:bg-border"
                  >
                    <span className="font-semibold">{w.name}</span>
                    <span className="text-sm text-muted">{w.items.length} exercícios ›</span>
                  </button>
                </li>
              ))}
          </ul>
        </Card>
      )}
      {preview && <WorkoutPreview workout={preview} onClose={() => setPreview(null)} />}

      <Card>
        <h2 className="text-lg font-bold">Instalar no iPhone</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>Abra este site no Safari.</li>
          <li>
            Toque em <strong className="text-text">Compartilhar</strong> (quadrado com seta para
            cima).
          </li>
          <li>
            Escolha <strong className="text-text">Adicionar à Tela de Início</strong> e confirme.
          </li>
          <li>Abra o app pelo ícone “Treino”. O login fica salvo entre aberturas.</li>
        </ol>
      </Card>

      <Button variant="danger" block disabled={logout.isPending} onClick={() => logout.mutate()}>
        Sair
      </Button>
    </div>
  );
}
