---
name: pr-workflow
description: Executa o fluxo de entrega do CodiCash, da tarefa ao PR em PT-BR (worktree, TDD, code review independente, PR gate com node scripts/gate.mjs e PR pelo template). Use ao implementar uma feature ou fix neste repositório.
disable-model-invocation: true
---

# PR workflow do CodiCash

Instância do fluxo de entrega deste repositório. A fonte de verdade é o [`AGENTS.md`](../../../AGENTS.md): esta skill é o roteiro de execução, na ordem, com os comandos do CodiCash.

## 1. Intake e isolamento

- Classifique a tarefa (Feature/Plano, Fix/Ajuste ou Exploração) conforme o §1 do `AGENTS.md`. Exploração é só leitura: pare aqui.
- Crie worktree e branch próprias a partir da `main`: `git worktree add -b agent/<slug> ../CodiCash-wt-<slug> main`. Nunca edite na `main`.
- Leia [`docs/arquitetura.md`](../../../docs/arquitetura.md) e, se mexer em banco, [`docs/dados.md`](../../../docs/dados.md).

## 2. Implementação

- Menor mudança completa; reaproveite helpers e padrões existentes.
- TDD: teste do comportamento primeiro (Vitest no `frontend/`, Vitest + Supertest no `backend/`), confirme que falha pelo motivo certo, implemente o mínimo.
- Em código que mexe com dinheiro, datas, auth ou estado compartilhado, cubra duplo envio, respostas fora de ordem e limites (vazio, zero, negativo, fuso).
- Loop rápido: `node scripts/gate.mjs check`; re-rode só a etapa que falhou com `node scripts/gate.mjs --only <etapa>`.

## 3. Code review independente

Dispare um subagente com contexto limpo aplicando [`pr-code-review`](../pr-code-review/SKILL.md) em `git diff origin/main...HEAD`, sem editar código. Aplique as correções válidas e revalide os testes da área.

## 4. PR gate

- `node scripts/gate.mjs` (skills, lint, typecheck, testes e builds de ambos e testes de integração do backend).
- Sem PostgreSQL local: `node scripts/gate.mjs --skip-backend-db` e registre na tabela do PR o que não rodou.
- Atualize a documentação viva do §5 do `AGENTS.md` quando a área alterada pedir.

## 5. Entrega

- Commits em Conventional Commits; push da branch `agent/<slug>`.
- PR em PT-BR pelo [`.github/pull_request_template.md`](../../../.github/pull_request_template.md), com a tabela real dos comandos executados, criado com `gh pr create --body-file <arquivo>` (UTF-8 sem BOM).
- Mudança visível de UI: 1–2 prints fora do repositório anexados com `--attach '<caminho>#<alt>'`; apague os temporários depois do upload.
- Nunca dê push na `main` nem rode `gh pr merge`: o autor revisa e faz o merge.
