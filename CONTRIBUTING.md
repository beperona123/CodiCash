# Contribuindo com o CodiCash

Obrigado pelo interesse. Este guia cobre o fluxo de contribuição e, em especial, como contribuir **usando agentes de IA** (Claude Code, Codex ou Antigravity) com as mesmas skills que o projeto usa.

## Antes de começar

1. Rode o projeto localmente seguindo a seção ["Rodar localmente"](README.md#rodar-localmente) do README.
2. Leia o [`AGENTS.md`](AGENTS.md): é o contrato do projeto (fluxo de trabalho, TDD, code review, PR gate e proibições), lido tanto por pessoas quanto por agentes.
3. Para contexto técnico, veja [`docs/arquitetura.md`](docs/arquitetura.md) e [`docs/dados.md`](docs/dados.md).

## Fluxo de contribuição

1. Crie uma branch a partir da `main` (`feat/<slug>`, `fix/<slug>` ou `agent/<slug>` quando feita por agente).
2. Escreva o teste antes da mudança (bug: teste de regressão que falha primeiro).
3. Sincronize as skills uma vez (`python scripts/sync_skills.py`, veja abaixo) e rode o PR gate local:
   ```bash
   node scripts/gate.mjs check            # loop rápido: lint, typecheck e testes unitários
   node scripts/gate.mjs                  # gate completo: skills, check, builds e testes do backend
   node scripts/gate.mjs --skip-backend-db  # sem PostgreSQL local para os testes de integração
   ```
4. Abra o PR em português seguindo o [template](.github/pull_request_template.md), com a tabela dos comandos que você rodou.

## Contribuindo com agentes

O código roda sem nenhuma skill instalada: elas deixam o agente seguir o mesmo fluxo usado no desenvolvimento. A primeira etapa do PR gate (`skills`) confere se elas estão sincronizadas, então rode `python scripts/sync_skills.py` uma vez antes do gate.

### Skills usadas no projeto

| Skill | Origem | Uso no projeto |
| --- | --- | --- |
| `workflow-gate` | [`.agents/skills/workflow-gate`](.agents/skills/workflow-gate/SKILL.md) (deste repositório) | Fluxo de entrega e PR gate do CodiCash. |
| `pr-code-review` | [`.agents/skills/pr-code-review`](.agents/skills/pr-code-review/SKILL.md) (deste repositório) | Code review independente do diff antes do PR. |
| `code-comments` | [beperona123/skills](https://github.com/beperona123/skills) | Padronização de comentários em PT-BR. |
| `project-docs` | [beperona123/skills](https://github.com/beperona123/skills) | Documentação viva em `docs/` e mapa no `AGENTS.md`. |
| `portfolio-readme-builder` | [beperona123/skills](https://github.com/beperona123/skills) | README, banner, galeria e diagramas. |
| `tdd` | [mattpocock/skills](https://github.com/mattpocock/skills) | Ciclo red → green → refactor. |
| `impeccable` | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Design e polimento da interface. |

Skills específicas do CodiCash ficam versionadas em `.agents/skills/`. As demais são declaradas em [`skills.json`](skills.json) com o repositório de origem e baixadas na sincronização; nenhuma cópia de terceiros entra no Git.

### Instalando as skills

Requer Python 3 e Git.

```bash
python scripts/sync_skills.py          # baixa as fontes do skills.json e instala tudo
python scripts/sync_skills.py --check  # confere se todos os agentes têm todas as skills
```

O sincronizador copia as skills para os diretórios de todos os agentes suportados (`~/.claude/skills`, `~/.codex/skills`, `~/.agents/skills`, `~/.gemini/config/skills` e `~/.gemini/antigravity/skills`), para que Claude Code, Codex e Antigravity usem exatamente o mesmo conjunto. Rode de novo sempre que o `skills.json` ou `.agents/skills/` mudar.

> Uma skill com o mesmo nome que já exista nesses diretórios é substituída pela versão declarada no projeto.

### Adicionando uma skill

- **Específica do CodiCash:** crie `.agents/skills/<nome>/SKILL.md`.
- **Externa:** adicione uma entrada em `sources` no `skills.json` (`name`, `repo`, `ref`, `skills` com os caminhos dentro do repositório e, se for só de chamada manual, `"invocation": "manual"`).

Depois rode `python scripts/sync_skills.py` e valide com `--check`.
