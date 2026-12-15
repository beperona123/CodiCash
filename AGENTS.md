# AGENTS.md — CodiCash

Toda mudança de planejamento (neste arquivo ou no planejamento geral) deve atualizar a issue de planejamento (mãe) [#9 — Planejamento Go Public](https://github.com/beperona123/CodiCash/issues/9) e suas subissues no GitHub Issues.

## Contexto do Projeto
**CodiCash** é uma aplicação full-stack de gestão financeira (vendas, despesas, dashboard com indicadores e gráficos, autenticação JWT com refresh token, 2FA, recuperação de senha por e-mail e integração com Discord OAuth/bot), preparada como projeto de portfólio.

- `backend/` — API REST em Fastify + TypeScript + Prisma ORM + PostgreSQL + Zod + Swagger + Vitest/Supertest.
- `frontend/` — Interface web em React + TypeScript + Vite + TailwindCSS + Recharts.

## Fluxo de Trabalho
- **1 branch e 1 PR por subissue**: mantenha cada PR restrito ao escopo e aos critérios de aceite da respectiva subissue.
  - *Exceção aprovada pelo autor (09/12/2026)*: as subissues `#1`, `#2` e `#3` (bloco de fundação: `.env.example`, dependências/lockfile e Docker/Compose) foram consolidadas em um único branch/PR (`fix/go-public-sub-issues` → `main`). As demais subissues (`#4`, `#5`, `#13`, `#6`, `#7`, `#8`) seguem a regra padrão de 1 branch / 1 PR por subissue.
- **Testes locais e TDD**:
  - Toda nova funcionalidade deve seguir **TDD (Red → Green → Refactor)**.
  - Lint, typecheck, build e a suíte completa de testes devem passar **localmente** antes de abrir qualquer PR.
- **CI/CD restrito ao deploy (`main` → `production` → Railway)**:
  - O workflow `.github/workflows/deploy-production.yml` dispara **somente** em `push` na branch `production` (ou `workflow_dispatch`), sem rodar em PRs nem em push na `main`.
  - Após o quality gate passar verde na branch `production`, o Railway (conectado à branch `production` com **Wait for CI**) faz o build e deploy automático via `railway.json` + `Dockerfile.railway`.
- **Planejamento vivo**: ao adicionar, remover, dividir ou replanejar tarefas, estimativas ou prazos, atualize a issue mãe (`#9`) e as subissues correspondentes antes ou junto da mudança.
- **Visibilidade**: mantenha o repositório privado até a conclusão do planejamento e confirmação explícita do autor para Go Public.
- **Calendário**: prazos consideram apenas dias úteis (sem fins de semana nem feriados) e estimativas assumem desenvolvimento assistido por IA.
