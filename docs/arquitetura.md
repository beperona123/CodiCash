# Arquitetura — CodiCash

Documentação técnica da arquitetura do **CodiCash**, aplicação full-stack de gestão financeira composta por API REST em **Fastify + TypeScript + Prisma + PostgreSQL** (`backend/`) e interface web em **React + TypeScript + Vite + TailwindCSS** (`frontend/`).

- Modelo de dados e esquema Prisma: [`docs/dados.md`](dados.md)
- Guia de deploy em produção (Railway + Neon PostgreSQL): [`docs/DEPLOY_RAILWAY.md`](DEPLOY_RAILWAY.md)
- Contrato interativo da API (Swagger / OpenAPI): `/docs` (configurado em `backend/src/config/swagger.ts`)

## Visão geral dos componentes

```mermaid
flowchart LR
    Browser["Navegador (Usuário)"]
    Discord["Discord OAuth / Bot"]
    SMTP["Servidor SMTP"]

    subgraph APP["CodiCash (Serviço Único em Produção)"]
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
    API -->|"OAuth2 / Embeds"| Discord
    API -->|"Recuperação de senha / 2FA"| SMTP
```

## Estrutura do repositório

| Diretório | Responsabilidade | Pontos de entrada principais |
|---|---|---|
| `backend/src/config/` | Validação de variáveis de ambiente (`Zod`), conexão DB, Swagger, logger, seed automático e cron | `env-schema.ts`, `env.ts`, `swagger.ts`, `auto-seed.ts`, `cron.ts` |
| `backend/src/routes/` | 37 módulos de rotas REST agrupados por domínio (`auth`, `demo`, `expenses`, `overview`, `sales`, `users`) com schemas OpenAPI | `app.ts`, `server.ts` |
| `backend/src/functions/` | Casos de uso e regras de negócio isoladas por domínio (`auth`, `expenses`, `notifications`, `sales`, `users`) | `functions/*/*.ts` |
| `backend/src/services/` | Orquestração do ambiente de demonstração (*lazy reset*, seed fictício e guardrails de bloqueio) | `demo-service.ts` |
| `backend/prisma/` | Schema relacional e histórico de migrações PostgreSQL | `schema.prisma`, `migrations/` |
| `frontend/src/pages/` | Páginas principais da aplicação web (Login, Dashboard, Vendas, Despesas, Configurações) | `SalesPage.tsx`, `ExpensesPage.tsx` |
| `frontend/src/components/` | Tabelas, modais de formulário, gráficos (`Recharts`) e fluxos de segurança/configurações | `common/`, `sales/`, `expenses/`, `settings/` |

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

## Autenticação, segurança e modo demonstração

- **Autenticação (`backend/src/app.ts`):** `app.authenticate` valida o header `Authorization: Bearer <token>` com `@fastify/jwt`, enquanto refresh tokens revogáveis são persistidos com hash na tabela `refreshtokens`.
- **Rate limiting e CORS:** `@fastify/rate-limit` limita `120 req/min` globalmente fora do ambiente `test` (e `5 req/min` em `POST /demo/reset`); `@fastify/cors` aceita `ENV.CORS_ORIGIN` com `credentials: true`.
- **Modo demonstração (`DEMO_MODE=true`):**
  - Hook `onRequest` bloqueia mutações destrutivas ou integrações externas via `isDemoBlockedRequest` retornando `403`.
  - Hook `preHandler` dispara *lazy reset* no login da conta demo (`ensureDemoDataReady`) e impõe teto configurável de registros (`DEMO_MAX_RECORDS`, padrão `150`) na criação de vendas e despesas.
- **Empacotamento em produção (`Dockerfile.railway` + `railway.json`):** quando `STATIC_FRONTEND_DIR` está presente, o Fastify serve os arquivos estáticos buildados do Vite via `@fastify/static` e redireciona rotas SPA (exceto prefixos `/docs`, `/health`, `/demo/`, `/users/`, `/sales/`, `/expenses/`, `/overview/`, `/auth/`, `/2fa/`) para `index.html`.
