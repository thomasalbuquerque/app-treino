export const dynamic = 'force-static';

export default function OfflinePage() {
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-6xl" aria-hidden>
        📶
      </div>
      <h1 className="text-2xl font-bold">Sem conexão</h1>
      <p className="text-muted">
        Esta tela ainda não estava salva no aparelho. Seu treino em andamento continua guardado —
        volte quando a internet voltar.
      </p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full reload on purpose */}
      <a href="/" className="mt-2 rounded-2xl bg-accent px-6 py-3 font-semibold text-black">
        Tentar de novo
      </a>
    </main>
  );
}
