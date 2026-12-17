# Arquitetura — CodiCash

Documentação técnica da arquitetura do **CodiCash**, aplicação full-stack de gestão financeira composta por API REST em **Fastify + TypeScript + Prisma + PostgreSQL** (`backend/`) e interface web em **React + TypeScript + Vite + TailwindCSS + Vitest** (`frontend/`).

- Modelo de dados e esquema Prisma: [`docs/dados.md`](dados.md)
- Contrato interativo da API (Swagger / OpenAPI): `/docs` (configurado em `backend/src/config/swagger.ts`)

## Visão geral dos componentes

```mermaid
flowchart LR
    Browser["Navegador (Usuário)"]
    Discord["Discord OAuth / Bot (Modo Completo)"]
    SMTP["Servidor SMTP (Modo Completo)"]

    subgraph APP["CodiCash"]
        Frontend["Frontend SPA (React + Vite)"]
        API["API REST (Fastify + Zod + Swagger)"]
        Demo["Hooks de Modo Demo e Lazy Reset"]
        Cron["Jobs Agendados (node-cron)"]
    end

    DB[("PostgreSQL (Prisma ORM)")]

    Browser -->|"HTTPS"| Frontend
    Frontend -->|"REST + Bearer JWT / Cookie"| API
    API --> Demo
    API --> DB
    Cron --> DB
    API -.->|"OAuth2 / Embeds"| Discord
    API -.->|"Recuperação de senha / 2FA"| SMTP
```

## Modos de execução e infraestrutura

O projeto suporta duas arquiteturas de execução controladas por `DEMO_MODE` (`false`, `true` ou `auto`) em `backend/src/config/env-schema.ts`. Com `DEMO_MODE=auto` (padrão do `docker-compose.yml`), a API entra em **modo completo** quando credenciais reais de SMTP e Discord estão preenchidas e cai automaticamente para o **modo demonstração** quando ausentes ou com placeholders:

| Aspecto | Arquitetura Raiz / Modo Completo (`DEMO_MODE=false`, padrão) | Versão Demo Pública em Produção (`DEMO_MODE=true`) |
|---|---|---|
| **Topologia** | Serviços separados (`docker-compose.yml`: `db` + `backend :3000` + `frontend :5173`) ou self-hosted dedicado | Serviço único Docker na **Railway** (`Dockerfile.railway` + `railway.json` com App Sleeping, porta `8080`, `HOST=::`, healthcheck `GET /health`) |
| **Frontend** | Servido separadamente (Vite dev/preview ou host estático) apontando para `VITE_API_URL` | Build estático servido pelo próprio Fastify via `@fastify/static` (`STATIC_FRONTEND_DIR=/app/public`) no mesmo domínio (*same-origin*) |
| **Banco de dados** | **PostgreSQL 16 próprio** (`DATABASE_URL` dedicada) | **Neon PostgreSQL** serverless (scale-to-zero); URL `-pooler` em runtime com conversão automática para conexão direta nas migrações Prisma (`backend/src/config/database-url.ts` ou `DIRECT_URL`) |
| **E-mail (SMTP)** | **Obrigatório** (`EMAIL_USER`, `EMAIL_PASS`) para verificação de conta, recuperação de senha e 2FA | **Opcional / desativado** (placeholders seguros no `env-schema.ts`; fluxos externos bloqueados com `403`) |
| **Discord (OAuth2 + Bot)** | **Obrigatório** (`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`, `DISCORD_BOT_TOKEN`, `DISCORD_TARGET_GUILD_ID`, `BOT_REQUIRED_PERMISSIONS_INT`) | **Opcional / desativado** (integrações externas bloqueadas pelos guardrails do demo) |
| **Jobs agendados (`node-cron`)** | Ativos por padrão (`ENABLE_CRON_JOBS=true`) | Desativados (`ENABLE_CRON_JOBS=false`) |
| **Dados e reset** | Dados persistentes reais gerenciados pelos usuários | Conta demo pré-configurada (`DEMO_ADMIN_EMAIL`/`DEMO_ADMIN_PASSWORD`), *lazy reset* (`DEMO_RESET_TTL_HOURS=6`), teto de registros (`DEMO_MAX_RECORDS=150`) e endpoint `POST /demo/reset` (sem botão na interface) |

### Pipeline de publicação em produção (`main` → `production`)

- PRs e pushes na `main` são validados localmente via `node scripts/gate.mjs`.
- Publicar na branch `production` dispara `.github/workflows/deploy-production.yml` (lint, typecheck, testes unitários do frontend, build de ambos, `prisma migrate deploy` e suíte Vitest do backend contra PostgreSQL 16).
- Com o workflow verde, a **Railway** (configurada com **Wait for CI** na branch `production`) faz build de `Dockerfile.railway`, aplica migrações via `backend/entrypoint.sh`, valida `GET /health` e publica a nova versão.

## Estrutura do repositório

| Diretório | Responsabilidade | Pontos de entrada principais |
|---|---|---|
| `backend/src/config/` | Validação de variáveis de ambiente (`Zod`), conexão DB, Swagger, logger, seed automático e cron | `env-schema.ts`, `env.ts`, `database-url.ts`, `swagger.ts`, `auto-seed.ts`, `cron.ts` |
| `backend/src/routes/` | 37 módulos de rotas REST agrupados por domínio (`auth`, `demo`, `expenses`, `overview`, `sales`, `users`) com schemas OpenAPI | `app.ts`, `server.ts` |
| `backend/src/functions/` | Casos de uso e regras de negócio isoladas por domínio (`auth`, `expenses`, `notifications`, `sales`, `users`) | `functions/*/*.ts` |
| `backend/src/services/` | Orquestração do ambiente de demonstração (*lazy reset*, seed fictício e guardrails de bloqueio) | `demo-service.ts` |
| `backend/prisma/` | Schema relacional e histórico de migrações PostgreSQL | `schema.prisma`, `migrations/` |
| `frontend/src/pages/` | Páginas principais da aplicação web (Login, Dashboard, Vendas, Despesas, Configurações) | `OverviewPage.tsx`, `SalesPage.tsx`, `ExpensesPage.tsx` |
| `frontend/src/components/` | Tabelas, modais de formulário, gráficos (`Recharts`) e fluxos de segurança/configurações | `common/`, `sales/`, `expenses/`, `settings/` |
| `frontend/src/utils/` | Validação de CPF, filtros de período e agregações financeiras com suíte unitária em Vitest | `isValidCPF.ts`, `balanceAggregations.ts`, `expenseAggregations.ts`, `salesAggregations.ts` |

## Contrato da API e Swagger / OpenAPI

Todas as rotas HTTP são registradas em `backend/src/app.ts` e documentadas via `@fastify/swagger` + `@fastify/swagger-ui` em `/docs` (`backend/src/config/swagger.ts`), com autenticação global `bearerAuth` (JWT).

| Prefixo / Domínio | Responsabilidade |
|---|---|
| `/health`, `/demo/*` | Healthcheck público, status da demonstração e restauração sob demanda de dados fictícios |
| `/login`, `/logout`, `/refresh`, `/auth/*`, `/2fa/*` | Autenticação JWT + refresh token em cookie, 2FA por código, verificação/reset de senha e OAuth2 com Discord |
| `/users/*` | Criação, leitura, atualização e exclusão de usuário, preferências de notificação (e-mail/Discord) e ativação de 2FA |
| `/sales/*` | CRUD de vendas, filtros por tipo/data, KPIs e séries para gráficos |
| `/expenses/*` | CRUD de despesas, filtros por categoria/status/período, KPIs e gráficos |
| `/overview/*` | KPIs consolidados e séries comparativas de receitas vs. despesas do dashboard principal |

## Autenticação, segurança e guardrails do modo demonstração

- **Autenticação (`backend/src/app.ts`):** `app.authenticate` valida o header `Authorization: Bearer <token>` com `@fastify/jwt`, enquanto refresh tokens revogáveis são persistidos com hash na tabela `refreshtokens`.
- **Rate limiting e CORS:** `@fastify/rate-limit` limita `120 req/min` globalmente fora do ambiente `test` (e `5 req/min` em `POST /demo/reset`); `@fastify/cors` aceita `ENV.CORS_ORIGIN` com `credentials: true`.
- **Guardrails de `DEMO_MODE=true`:**
  - Hook `onRequest` bloqueia mutações destrutivas ou integrações externas via `isDemoBlockedRequest` retornando `403`, e o frontend espelha esse bloqueio desabilitando visualmente os controles correspondentes (login, cadastro, recuperação de senha e configurações) com aviso explicativo.
  - Hook `preHandler` dispara *lazy reset* no login da conta demo (`ensureDemoDataReady`) e impõe teto configurável de registros (`DEMO_MAX_RECORDS`, padrão `150`) na criação de vendas e despesas.
- **Fallback SPA em serviço único:** quando `STATIC_FRONTEND_DIR` está presente, o Fastify serve o build do Vite e redireciona rotas SPA (exceto prefixos `/docs`, `/health`, `/demo/`, `/users/`, `/sales/`, `/expenses/`, `/overview/`, `/auth/`, `/2fa/`) para `index.html`.
