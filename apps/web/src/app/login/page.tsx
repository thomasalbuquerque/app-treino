import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/login-form';

export default function LoginPage() {
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="mb-10 text-center">
        <div className="text-6xl" aria-hidden>
          🏋️
        </div>
        <h1 className="mt-3 text-3xl font-bold">Treino</h1>
        <p className="mt-1 text-muted">Seu registro de musculação em casa</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
