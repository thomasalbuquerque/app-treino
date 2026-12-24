# Treino — app pessoal de hipertrofia (PWA)

App web mobile-first, instalável no iPhone (Adicionar à Tela de Início), para registrar treinos de musculação feitos em casa: mostra qual treino fazer agora (sequência fixa, dia da semana dinâmico), a imagem de cada exercício, o que você fez na última vez e sugere quando subir carga. Funciona sem internet e sincroniza quando a conexão volta.

![Telas: início, treino, exercício e modo offline](docs/screenshots.png)

## Stack

| Camada    | Tecnologia                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------- |
| Monorepo  | pnpm workspaces: `apps/web`, `apps/api`, `packages/contracts`                                   |
| Frontend  | Next.js 16 (App Router), React 19, Tailwind CSS 4, TanStack Query, Zustand, idb-keyval, Serwist |
| Backend   | NestJS 12 (ESM), Clean Architecture + DDD, argon2, JWT                                          |
| Banco     | PostgreSQL 17 + Prisma 7 (driver adapter `pg`)                                                  |
| Contratos | `packages/contracts`: schemas zod + tipos usados no front e no back                             |
| Testes    | Vitest (unitários, use cases, e2e com supertest, React Testing Library)                         |
| Deploy    | Vercel (web) + Fly.io em São Paulo (API + Postgres)                                             |

## Arquitetura

```
 iPhone (PWA) ──► Vercel: Next.js ── rewrite /api/* ──► Fly.io: NestJS ──► Postgres
   IndexedDB (sessão local + fila de envio)      cookies httpOnly first-party no domínio da Vercel
```

Camadas da API (regra de dependência apontando para dentro):

```
presentation (controllers, guard, filtro de erros, validação zod)
      │
      ▼
application (use cases, ports: Clock, TransactionRunner, PasswordHasher, TokenService, PlanCatalog…)
      │
      ▼
domain (entidades, aggregates, value objects, erros, interfaces de repositório) — TypeScript puro

infrastructure (Prisma repos + mappers, argon2, JWT, SystemClock) ──implementa──► ports/repos
```

Bounded contexts em `apps/api/src/modules`:

| Context    | Responsabilidade                                                                           |
| ---------- | ------------------------------------------------------------------------------------------ |
| `identity` | Usuário, login/refresh/logout com cookies, `GET /me`                                       |
| `catalog`  | Exercícios e planos (`GET /plans`, `GET /exercises`)                                       |
| `training` | `UserProgram` (ponteiro da sequência), `WorkoutSession`, histórico, última vez, progressão |

As regras de negócio 1–18 da especificação estão nos aggregates `UserProgram` e `WorkoutSession` e nos serviços de domínio `calendarWorkoutFor`, `selectLastPerformance` e `adviseProgression`, todos com testes unitários.

## Rodando localmente

Pré-requisitos: Node 22+, pnpm 10 (`corepack enable`), Docker.

```bash
pnpm i
cp apps/api/.env.example apps/api/.env          # troque JWT_ACCESS_SECRET (mín. 16 caracteres)
cp apps/web/.env.example apps/web/.env.local
pnpm db:up        # Postgres de dev (5432) e de teste (5433)
pnpm db:migrate
pnpm db:seed      # catálogo + planos 4x, 5x e 6x (+ usuário, se SEED_USER_EMAIL/SEED_USER_PASSWORD)
pnpm dev          # web em http://localhost:3000, API em http://localhost:3001
```

Com `ALLOW_SIGNUP=true` (padrão em dev) você pode criar um usuário com:

```bash
curl -X POST localhost:3001/api/auth/register -H 'content-type: application/json' \
  -d '{"email":"voce@exemplo.com","password":"uma-senha-forte"}'
```

O front sempre chama `/api/*` no próprio domínio; o Next faz rewrite para `API_URL`. Assim o fluxo de cookies em dev é o mesmo da produção. O service worker só é gerado no build de produção (`pnpm --filter web build && pnpm --filter web start`).

## Testes

```bash
pnpm test        # unitários: contracts, domínio + use cases da API, outbox e componentes do front
pnpm db:up       # se ainda não estiver rodando
pnpm test:e2e    # e2e da API contra o banco postgres-test (porta 5433)
pnpm lint && pnpm typecheck
```

O e2e só roda contra bancos cujo nome termina em `_test`; ele aplica as migrations, limpa os dados de usuário e roda o seed antes da suíte.

O CI (GitHub Actions, `.github/workflows/ci.yml`) roda install, lint, typecheck, unitários, e2e (com serviço Postgres) e build a cada push e PR.

## Deploy

### API no Fly.io (região `gru`, São Paulo)

O `fly.toml` na raiz define o app da API: build pelo `apps/api/Dockerfile` (contexto na raiz do monorepo), máquina `shared-cpu-1x` de 512 MB, health check em `/api/health` e **auto stop/start** (a máquina desliga quando fica ociosa e liga na próxima requisição, então só é cobrada enquanto roda). `NODE_ENV`, `PORT`, `TRUST_PROXY`, `COOKIE_SECURE` e `ALLOW_SIGNUP=false` já estão no `[env]`.

O banco é um **Managed Postgres** do Fly no plano Developer (US$ 4/mês, região `gru`), com réplica e backup diário feitos pelo Fly. Um cluster guarda vários bancos (um banco + um usuário por app). Ele pausa depois de 15 min sem conexão e leva uns 8 a 15 s para acordar; o `prisma.config.ts` acrescenta `connect_timeout=30` à URL para o `migrate deploy` esperar.

1. `fly apps create app-treino-api` (se o nome estiver ocupado, escolha outro e ajuste `app` no `fly.toml`).
2. Banco (uma vez por cluster, depois um banco/usuário por app):
   - `fly mpg create --name <cluster> --region gru --plan developer`
   - `fly mpg databases create` (banco `treino`) e `fly mpg users create` (usuário `treino`, papel `schema_admin`, que pode rodar migrations)
   - `fly mpg attach <cluster-id> -a app-treino-api --database treino --username treino` grava o `DATABASE_URL` como segredo.
3. Segredos restantes:

   | Segredo                                  | Valor                                                    |
   | ---------------------------------------- | -------------------------------------------------------- |
   | `JWT_ACCESS_SECRET`                      | um segredo longo e aleatório (`openssl rand -base64 48`) |
   | `SEED_ON_START`                          | `true` (o seed é idempotente; pode deixar ligado)        |
   | `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` | seu login (só é usado se o usuário ainda não existir)    |

4. `fly deploy` na raiz do repositório. A URL fica `https://<app>.fly.dev`.

**Deploy automático:** a cada push na `main`, depois que o CI passa, o workflow `.github/workflows/deploy-api.yml` roda `flyctl deploy --remote-only`. Ele precisa do segredo `FLY_API_TOKEN` no GitHub (`fly tokens create deploy -a app-treino-api`, depois `gh secret set FLY_API_TOKEN`). Também dá para disparar à mão na aba Actions. O web é publicado pela integração Git da própria Vercel.

O container roda `prisma migrate deploy`, depois o seed (se `SEED_ON_START=true`) e então `node dist/main.js`.

**Seed em produção, uma vez, sem `SEED_ON_START`:** `fly ssh console -C "npx prisma db seed"`. Depois de criar seu usuário você pode remover `SEED_USER_PASSWORD` com `fly secrets unset SEED_USER_PASSWORD`.

### Web na Vercel

1. Importe o repositório. **Root Directory:** `apps/web`. Framework: Next.js. A Vercel detecta o pnpm pelo lockfile.
2. Variável de ambiente `API_URL` = URL pública da API no Fly.io (ex.: `https://app-treino-api.fly.dev`). Ela é usada nos rewrites, então precisa existir **antes** do build.
3. O build (`pnpm --filter @treino/contracts build && … && next build --webpack`) já gera o service worker.

## Instalar no iPhone

1. Abra o site da Vercel no **Safari** e faça login.
2. Toque em **Compartilhar** (quadrado com a seta para cima).
3. Escolha **Adicionar à Tela de Início** e confirme.
4. Abra pelo ícone “Treino”. A sessão fica salva (refresh token de 30 dias, renovado a cada uso).

## Como adicionar ou mudar um plano

Só dados, nenhuma mudança de código:

1. Em `apps/api/prisma/seed-data.ts`, acrescente um item em `plans` com `code` (ex.: `PLAN_3X`), `name` e a lista ordenada de `workouts` (`code`, `name`, `suggestedWeekday` 1–7 e `items` no formato `['slug-do-exercicio', '4x8-12']`, `'3xF'` para “até 1–2 da falha” ou `'3x30-60s'` para tempo).
2. Exercícios novos vão em `exercises` (+ imagem `apps/web/public/exercises/<slug>.webp`).
3. Rode `pnpm db:seed` (ou faça deploy com `SEED_ON_START=true`). O plano aparece em Ajustes.

Para mudar um plano existente, edite os `workouts` dele e rode o seed de novo. Treinos que saírem do plano são apagados se nunca foram usados; se já têm histórico, ficam “aposentados” (`retiredAt`): somem do plano e da rotação, mas o histórico continua com o nome da época. Se o plano ficar mais curto, quem estava numa posição que deixou de existir volta para o primeiro treino.

### Planos atuais

| Plano | Seg    | Ter    | Qua           | Qui           | Sex      | Sáb    |
| ----- | ------ | ------ | ------------- | ------------- | -------- | ------ |
| 4x    | Push A | Pull A | —             | Legs Completo | Superior | —      |
| 5x    | Push A | Pull A | Legs Completo | Push B        | Pull B   | —      |
| 6x    | Push A | Pull A | Legs A        | Push B        | Pull B   | Legs B |

## Modo Auto

O plano `PLAN_AUTO` não tem sequência fixa: a cada abertura o app monta o treino do dia a partir do histórico (de qualquer plano). Regras, em `apps/api/src/modules/training/domain/services/auto-recommender.ts`:

- Cada exercício tem um padrão de movimento (`pattern` no seed), que pertence a Push, Pull, Legs ou Core.
- Um grupo treinado hoje ou ontem descansa (um exercício de peito ontem = nada de tríceps hoje).
- Entre os grupos que não estão descansando, vem o treinado há mais tempo (nunca = mais antigo); empate segue Push → Pull → Legs depois do último.
- Cada posição do treino pega o exercício daquele padrão feito há mais tempo, então as variações se alternam. Abdômen entra no fim quando não foi treinado hoje ou ontem.
- Séries e faixa de reps de cada exercício vêm do campo `auto` do seed (ex.: `3x8-12`).

Os templates do plano Auto (`AUTO_PUSH`, `AUTO_PULL`, `AUTO_LEGS`) não têm itens: o app envia os exercícios recomendados ao iniciar a sessão (`items` em `POST /sessions`).

## Imagens dos exercícios

As 34 imagens originais foram identificadas pelo título escrito no topo de cada uma e convertidas para `apps/web/public/exercises/<slug>.webp` (largura máx. 1200 px, qualidade 80). Nenhuma está faltando.

- `node apps/web/scripts/import-exercise-images.mjs mapa.json` converte novas fotos (`{ "slug": "/caminho/foto.png" }`).
- `node apps/web/scripts/generate-placeholders.mjs` gera placeholders para slugs sem imagem.
- `node apps/web/scripts/generate-icons.mjs` regera os ícones do PWA a partir de `public/icons/icon.svg`.

## Decisões

- **TypeScript 6.0** em vez do 7.0: o TS 7 (compilador nativo) ainda não expõe a API que o Next, o typescript-eslint e os decorators do Nest usam.
- **NestJS 12 é ESM-only**, então a API é `"type": "module"` com imports `.js`. Em dev a API roda com `tsc --watch` + `node --watch`, porque o `tsx`/esbuild não emite `emitDecoratorMetadata`, que a injeção de dependências do Nest precisa. Os testes usam Vitest com SWC pelo mesmo motivo.
- **Prisma 7** usa o generator `prisma-client` (cliente gerado em `src/generated`, fora do git) e o driver adapter `@prisma/adapter-pg`. A URL do banco fica em `prisma.config.ts`.
- **Transações:** um `TransactionRunner` (port) com implementação Prisma via `AsyncLocalStorage`; os repositórios usam o client da transação ambiente sem saber disso.
- **IDs dos logs de exercício também são gerados no cliente:** `POST /api/sessions` aceita `exerciseLogIds` (opcional, na ordem do treino). Assim o app consegue iniciar um treino e salvar séries totalmente offline, com todas as escritas idempotentes.
- **Rule 14 em sessões finalizadas:** ao corrigir um treino `COMPLETED`, o status do exercício é recalculado (com série concluída → `DONE`, senão `SKIPPED`), para manter a regra 15 consistente.
- **Pular treino** aceita um `id` opcional do cliente, o que torna o pulo idempotente quando reenviado pela fila offline.
- **Proteção de rotas** pelo `proxy.ts` (novo nome do middleware no Next 16), que verifica o cookie de refresh. O access token expira em 15 min e é renovado no cliente em qualquer 401.
- **Erros extras** além da tabela da especificação: `INVALID_CREDENTIALS` (401), `SIGNUP_DISABLED` (403), `EMAIL_ALREADY_REGISTERED` (409), `INVALID_FINISH_TIME` (422) e `TOO_MANY_REQUESTS` (429).
- **Service worker com Serwist** (`@serwist/next`): o plugin depende de webpack, então o build de produção usa `next build --webpack`, e o dev usa Turbopack sem service worker. `/api/*` nunca é cacheado pelo SW (a fonte offline é o IndexedDB). Imagens dos exercícios e ícones são baixados na instalação do SW (lista gerada por `scripts/generate-sw-assets.mjs`) e servidos cache-first; HTML é network-first.
- **Navegação dentro do treino** (`/treino`, `/treino/<id>`, `/treino/resumo`) usa a History API integrada ao router do Next, sem ida ao servidor. Se uma dessas URLs for aberta offline sem cache, o SW serve a página `/treino` em cache, que renderiza a tela certa pelo caminho.
- **Imagens com `next/image` `unoptimized`:** elas já são WebP otimizados, e manter a URL `/exercises/<slug>.webp` permite que o service worker as sirva offline.
- **Páginas offline por versão:** o service worker guarda `/` e `/treino` na instalação (e a tela inicial pede isso de novo depois do login), num cache separado para cada build, porque o HTML de um build só funciona com os scripts dele. Assim dá para abrir o app e fazer o treino inteiro sem internet, mesmo sem nunca ter aberto a tela de treino.
- **Internet lenta:** cada requisição desiste depois de 30 s e é reenviada (as escritas são idempotentes). Se a resposta demorar mais de 3 s, a tela inicial mostra a cópia salva e atualiza quando a resposta chegar. Cada série entra na fila de envio no mesmo instante em que é marcada. Falha de rede ao renovar a sessão nunca manda para o login.
- **Barra de status `default` no iOS** (não `black-translucent`): desde o iOS 26, a translúcida faz o sistema desfocar o topo da página. Por isso os cabeçalhos também têm fundo opaco, sem `backdrop-blur`. O iOS grava esse estilo ao instalar o ícone, então ícones antigos só mudam se forem removidos e adicionados de novo.
- **Trocar de plano exige internet** (é raro e precisa validar no servidor que não há treino em andamento). Começar, registrar, concluir, pular e finalizar treino funcionam offline.
- **Descanso padrão:** 80 s nos exercícios compostos pesados e 50 s em todos os outros (`COMPOUND_REST` e `REST` em `seed-data.ts`).
- **Throttling** global de 300 req/min por IP e 10 logins/min. A API confia no `X-Forwarded-For` (`TRUST_PROXY=true`), já que fica atrás do proxy da Vercel e do Fly.io.
- **`SEED_ON_START`** (opcional) roda o seed idempotente a cada deploy, para que mudanças no catálogo/planos entrem só com dados.
- **Gráfico** do histórico por exercício em SVG simples, sem biblioteca.
