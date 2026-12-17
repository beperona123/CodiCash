# AGENTS.md — CodiCash

Fonte única de verdade para todos os agentes (**Claude Code**, **Antigravity** e **Codex**). `CLAUDE.md` delega diretamente para este arquivo.

Toda mudança de planejamento (neste arquivo ou no planejamento geral) deve atualizar a issue de planejamento (mãe) [#9 — Planejamento Go Public](https://github.com/beperona123/CodiCash/issues/9) e suas subissues no GitHub Issues.

## Contexto do Projeto

**CodiCash** é uma aplicação full-stack de gestão financeira (vendas, despesas, dashboard com indicadores e gráficos, autenticação JWT com refresh token, 2FA, recuperação de senha por e-mail e integração com Discord OAuth/bot), preparada como projeto de portfólio.

- `backend/` — API REST em Fastify + TypeScript + Prisma ORM + PostgreSQL + Zod + Swagger + Vitest/Supertest.
- `frontend/` — Interface web em React + TypeScript + Vite + TailwindCSS + Recharts + Vitest.

**Leia antes de planejar ou editar (contexto técnico):**
- Arquitetura, modos de execução (raiz/completo vs. demo Railway + Neon), auth e pipeline de produção: [`docs/arquitetura.md`](docs/arquitetura.md)
- Modelo de dados, tabelas e migrações Prisma: [`docs/dados.md`](docs/dados.md)
- Contrato das rotas da API (Swagger/OpenAPI): `backend/src/config/swagger.ts` e `backend/src/routes/**` (servido em `/docs`)

## 1. Intake (classifique antes de tocar em qualquer arquivo)

| Modo | Exemplos | Isolamento (Worktree + Branch) | TDD | Code Review + Gate |
|---|---|---|---|---|
| **1. Feature / Plano** | Nova funcionalidade, regra de negócio, mudança estrutural | Worktree próprio + branch `agent/<slug>` (nunca editar na `main`; 1 branch / 1 PR por subissue) | Sim (Red → Green → Refactor) | Sim |
| **2. Fix / Ajuste** | Bug fix, regressão, ajuste visual/copy | Worktree próprio + branch `agent/<slug>` (nunca editar na `main`) | Bug: teste de regressão falhando antes. Copy/trivial: não | Sim |
| **3. Exploração / Dúvida** | Pesquisa, auditoria, pergunta | Nenhum (somente leitura) | Não | Não |

- *Exceção histórica aprovada pelo autor (09/12/2026)*: as subissues `#1`, `#2` e `#3` foram consolidadas em `fix/go-public-sub-issues`. As demais seguem 1 branch / 1 PR por subissue.

### Worktree, Branch e PRs Empilhados (Stacking)

- **Nunca edite código diretamente na `main`** nem misture alterações não relacionadas no checkout principal.
- **Isolamento por frente de trabalho:** use um worktree isolado + branch própria (`agent/<slug>`) para cada frente (ex.: `git worktree add -b agent/<slug> ../CodiCash-wt-<slug> main`).
- **Mudanças sequenciais no mesmo worktree:** permitido implementar várias mudanças coerentes em sequência no mesmo worktree, desde que **todas** passem por TDD, Code Review independente e PR Gate final.
- **Stacked PRs (PRs empilhados):** quando uma entrega crescer ou tiver partes semanticamente independentes (ex.: base/refatoração → feature → ajuste final), encadeie branches (`agent/<parte-1>` a partir de `main`, `agent/<parte-2>` a partir de `agent/<parte-1>`) e abra PRs apontando para a branch anterior (`--base agent/<parte-1>`) para manter entregas pequenas e semanticamente coerentes.
- **Limpeza segura pós-merge:** remova worktrees já mergeadas apenas quando não houver arquivos não commitados (nunca apague arquivos não commitados ou não rastreados sem confirmação).

## 2. Governança de Skills (Claude, Antigravity e Codex)

- **Específicas do CodiCash** (`pr-workflow`, `pr-code-review`): versionadas em `.agents/skills/<nome>/SKILL.md`, com nome que não colide com skills gerais ou de terceiros.
- **Gerais do autor** ([beperona123/skills](https://github.com/beperona123/skills): `workflow-gate`, `project-docs`, `code-comments`, `portfolio-readme-builder`) e **de terceiros** (`tdd`, `impeccable`): declaradas em `sources` do [`skills.json`](skills.json) com o repositório de origem. Nunca são copiadas para o Git.
- **Sincronização só no nível do projeto:** `python scripts/sync_skills.py` baixa as externas para `.agents/skills/` (ignoradas via `.agents/skills/.gitignore`, gerado pelo script) e espelha tudo em `.claude/skills/`. Nunca escreve nos diretórios globais dos agentes (`~/.claude`, `~/.codex`, `~/.gemini`, `~/.agents`).
- **Ao iniciar em um novo ambiente ou container:** rode `python scripts/sync_skills.py --check`; se falhar, rode `python scripts/sync_skills.py`.
- **Ao adicionar uma skill:** específica do projeto em `.agents/skills/<nome>/SKILL.md`; geral do autor publicada em `beperona123/skills` e declarada em `sources`; de terceiros declarada em `sources` com o upstream. Depois sincronize e valide com `--check`.
- Guia para contribuidores (humanos e agentes): [`CONTRIBUTING.md`](CONTRIBUTING.md).

## 3. Fluxo de Engenharia e Qualidade

1. **Anti-overengineering:** resolva o escopo pedido com a menor mudança completa. Reaproveite helpers/padrões existentes; não crie abstrações especulativas, configs nem dependências novas para poucas linhas.
2. **TDD (Red → Green → Refactor):** escreva o teste do comportamento observável primeiro, confirme que falha pelo motivo certo e implemente o mínimo para passar.
3. **Edge cases, idempotência e race conditions:** em código que muta estado ou manipula dinheiro/datas/auth, verifique duplo envio, respostas fora de ordem, estado compartilhado atômico, callbacks duplicados e limites (vazio, zero, negativo, fuso horário) e cubra com teste.
4. **Code Review por subagente independente (antes do PR Gate):** dispare um subagente com contexto limpo aplicando [`.agents/skills/pr-code-review/SKILL.md`](.agents/skills/pr-code-review/SKILL.md) no diff completo (sem editar código). O agente principal aplica as correções válidas e revalida os testes da área alterada.
5. **PR Gate local:**
   - Loop rápido enquanto edita: `node scripts/gate.mjs check` (lint + typecheck + testes unitários do frontend + lint/typecheck do backend).
   - Gate completo antes do push/PR: `node scripts/gate.mjs` (check + build de ambos + testes do backend).
   - Se uma etapa falhar, corrija e re-rode só ela durante o loop (`node scripts/gate.mjs --only <etapa>`). Se o fix tocou em código de produção, faça uma passada final limpa do gate antes de abrir o PR.
   - Sem banco PostgreSQL local rodando para a suíte de integração do backend, rode `node scripts/gate.mjs --skip-backend-db` e registre explicitamente na tabela do PR o que não rodou.
6. **Entrega do PR (sempre em PT-BR):**
   - Siga [`.github/pull_request_template.md`](.github/pull_request_template.md): título em Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, `ci:`), tipo no topo, tabela real dos comandos/testes executados e impacto/reversão.
   - **Evidência visual descartável (somente mudanças visíveis de UI):** salve 1–2 prints pontuais fora do repositório (`$env:TEMP\pr-evidence\` ou `/tmp/pr-evidence/`), anexe **obrigatoriamente** as imagens reais via `gh pr create --body-file <arquivo> --attach '<caminho>#<alt>'` (ou `gh pr edit <N> --attach`, sempre com `--body-file` em UTF-8 sem BOM) e apague os arquivos temporários após confirmar o upload. **Nunca substitua prints anexados por descrição em texto. 0 bytes de imagem no Git.**

## 4. Proibições Duras e Regras Operacionais

- **Git:** nunca dê push direto na `main` e nunca execute `gh pr merge` (o autor revisa e faz merge).
- **Integridade de testes:** nunca use `.skip`, `.only`, `xit`, `test.fixme`, nem delete ou enfraqueça testes para forçar o verde.
- **Zero papelada de processo no Git:** nunca commite `visual-qa.md`, `code-review.md`, `test-edits.md`, pastas `fix-*` nem prints de PR.
- **CI/CD restrito ao deploy (`main` → `production` → Railway):** `.github/workflows/deploy-production.yml` dispara somente em `push` na branch `production` (ou `workflow_dispatch`), sem rodar em PRs nem em push na `main`. Após o CI passar verde na `production`, o Railway (**Wait for CI**) faz build e deploy via `railway.json` + `Dockerfile.railway`.
- **Planejamento vivo:** ao adicionar, remover, dividir ou replanejar tarefas, estimativas ou prazos, atualize a issue mãe (`#9`) e as subissues correspondentes antes ou junto da mudança.
- **Visibilidade:** mantenha o repositório privado até a conclusão do planejamento e confirmação explícita do autor para Go Public.
- **Calendário:** prazos consideram apenas dias úteis (sem fins de semana nem feriados) e estimativas assumem desenvolvimento assistido por IA.

## 5. Documentação Viva (PT-BR)

Toda documentação técnica deste repositório segue padrão PT-BR (exceto exceções intencionais como `README.en.md` e `LICENSE`).

| Área alterada no código | Documentação a atualizar |
|---|---|
| `backend/src/app.ts`, `backend/src/config/`, `backend/src/services/`, `frontend/src/`, `Dockerfile.railway`, `railway.json`, `.github/workflows/deploy-production.yml` | [`docs/arquitetura.md`](docs/arquitetura.md) |
| `backend/prisma/schema.prisma`, `backend/prisma/migrations/` | [`docs/dados.md`](docs/dados.md) |
| `backend/src/routes/**`, `backend/src/config/swagger.ts` | Schemas OpenAPI/Swagger das rotas (servidos em `/docs`) |

- **Ao entregar feature ou mudança arquitetural:** atualize no mesmo PR os documentos mapeados acima (e o schema Swagger/OpenAPI ao criar ou alterar rota).
- **Manutenção contínua:** se notar divergência entre documentação e código durante qualquer tarefa, corrija o documento junto.
- **Sem excesso de arquivos:** mantenha a documentação agrupada por domínio em `docs/`; não crie um `.md` por rota ou tabela.
