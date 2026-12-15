# Guia de Deploy Demo (Portfólio) — Railway Single-Service + Neon PostgreSQL Free

Este guia documenta a configuração de **custo mínimo** para manter uma versão funcional de portfólio do **CodiCash** no ar usando:

- **Railway (1 único serviço Docker)** com `sleepApplication: true` (App Sleeping via `railway.json` + `Dockerfile.railway`).
- **Neon PostgreSQL (Free Tier)** com **scale-to-zero** automático após 5 minutos de inatividade (sem cartão de crédito).
- **Modo Demo (`DEMO_MODE=true`)**: login em 1 clique na tela inicial, guardrails bloqueando mutações destrutivas/externas, rate limit, crons desligados (`ENABLE_CRON_JOBS=false`) e **Lazy Reset** automático a cada 6 horas + botão *"Restaurar dados"*.

---

## 1. Criar o Banco Serverless no Neon (Grátis)

1. Crie uma conta em [neon.tech](https://neon.tech) e crie um projeto `codicash-demo` (PostgreSQL 16).
2. Copie a **Connection String** (preferencialmente a URL com `-pooler` para runtime, com `?sslmode=require`).
3. O Neon entra em suspensão automática após 5 min sem queries (custo **$0**).

---

## 2. Configurar o Serviço Único no Railway

1. No Railway, crie um novo projeto → **Deploy from GitHub Repo** → selecione `beperona123/CodiCash`.
2. O Railway detectará automaticamente o arquivo [`railway.json`](../railway.json) na raiz, que já configura:
   - `Dockerfile.railway` (builda o frontend Vite + backend Fastify em um único container)
   - Healthcheck em `GET /health`
   - **App Sleeping (`sleepApplication: true`)**
3. Em **Service Settings → Source**:
   - **Branch connected to production:** `production`
   - Ative **Wait for CI** (assim o Railway só inicia o build quando o workflow `.github/workflows/deploy-production.yml` do GitHub Actions terminar verde).
4. Em **Service Settings → Networking**:
   - Clique em **Generate Domain** (ex.: `codicash-demo.up.railway.app`) com **Target Port `8080`** (padrão do `Dockerfile.railway`).
5. Em **Workspace Settings → Billing**:
   - Configure um **Hard Usage Limit** (ex.: `$5`) como proteção contra picos inesperados.

---

## 3. Variáveis de Ambiente no Railway

Cole as variáveis abaixo na aba **Variables** do serviço no Railway (substituindo `<SEU-DOMINIO>` e os segredos):

```env
NODE_ENV=production
DEMO_MODE=true
ENABLE_CRON_JOBS=false
COOKIE_SAME_SITE=lax

DATABASE_URL=postgresql://<USER>:<PASS>@<HOST>-pooler.aws.neon.tech/<DB>?sslmode=require

API_URL=https://<SEU-DOMINIO>.up.railway.app
FRONTEND_URL=https://<SEU-DOMINIO>.up.railway.app
CORS_ORIGIN=https://<SEU-DOMINIO>.up.railway.app

JWT_SECRET=<gere-com-openssl-rand-hex-32>
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<gere-com-openssl-rand-hex-32>
JWT_REFRESH_EXPIRES_IN=1d
COOKIE_SECRET=<gere-com-openssl-rand-hex-32>

# Opcionais (valores padrão já existem)
DEMO_ADMIN_EMAIL=demo@codicash.dev
DEMO_ADMIN_PASSWORD=Demo@1234
DEMO_RESET_TTL_HOURS=6
DEMO_MAX_RECORDS=150
```

> **Observação:** como `DEMO_MODE=true`, variáveis de **SMTP** e **Discord OAuth/Bot** são totalmente opcionais e não precisam ser preenchidas. O `Dockerfile.railway` usa `node:22-bookworm-slim` com `openssl` + `ca-certificates`, define `PORT=8080` e `HOST=::` (dual-stack IPv6/IPv4 para o healthcheck interno do Railway) e converte automaticamente URLs `-pooler` do Neon para conexão direta nas migrações do Prisma (ou respeita `DIRECT_URL` caso informado).

---

## 4. Fluxo de Deploy (`main` → `production`)

O pipeline do GitHub Actions **não roda** em PRs nem em push na `main` (os testes rodam localmente antes da abertura de cada PR). Para publicar uma nova versão no Railway:

```bash
git checkout main
git pull origin main
git checkout -B production main
git push origin production
```

Ao enviar para `production`:
1. O workflow `.github/workflows/deploy-production.yml` executa lint, typecheck, build, migrations e toda a suíte Vitest com PostgreSQL 16.
2. Se tudo ficar verde, o Railway (com **Wait for CI**) faz o build de `Dockerfile.railway`, aplica `prisma migrate deploy` via `entrypoint.sh`, valida `GET /health` e coloca a nova versão no ar.
