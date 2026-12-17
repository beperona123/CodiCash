# Verificação, Concorrência, Evidência Visual e Entrega de PR (PT-BR)

## 1. Verificação Antes de Concluir

**Princípio central:** Evidência antes de afirmações, sempre.
Violar a letra desta regra é violar o espírito desta regra.

### A Lei de Ferro

```text
NENHUMA AFIRMAÇÃO DE CONCLUSÃO SEM EVIDÊNCIA FRESCA DE VERIFICAÇÃO
```

Se você não rodou o comando de verificação nesta execução após a última edição, você não pode afirmar que passa.

### A Função de Gate

Antes de afirmar qualquer status ou abrir PR:
1. **IDENTIFICAR:** qual comando prova esta afirmação?
2. **RODAR:** executar o comando completo (fresco, sem cache enganoso).
3. **LER:** ler a saída completa, checar o exit code e contar falhas.
4. **VERIFICAR:** a saída confirma a afirmação?
   - Se **NÃO:** informe o status real com evidência.
   - Se **SIM:** informe a afirmação COM a evidência (comando + contagem real).
5. **SÓ ENTÃO:** faça a afirmação ou avance para o PR.

### Falhas comuns proibidas

| Afirmação | Exige | Não é suficiente |
|---|---|---|
| Testes passam | Saída real do comando: 0 falhas | Rodada anterior, "deve passar" |
| Linter limpo | Saída real do linter: 0 erros | Checagem parcial, extrapolação |
| Build funciona | Comando de build: exit 0 | Só linter passando |
| Bug corrigido | Teste do sintoma original falhou antes e passa agora | Só mudou código e assumiu fix |
| Requisitos atendidos | Checagem item a item contra a tarefa/issue | Apenas testes antigos passando |

### Sinais de alerta — PARE

- Usar "deve funcionar", "provavelmente", "parece certo".
- Declarar "Pronto!" antes de rodar a verificação.
- Abrir commit/push/PR sem rodar o gate.
- Confiar em relatório de subagente sem conferir o `git diff` e a saída real dos testes.
- Usar `.skip`, `.only`, `xit`, `test.fixme`, deletar teste existente ou enfraquecer asserção para forçar o verde.

---

## 2. Checklist de Edge Cases, Idempotência e Race Conditions

Antes de enviar código que altera estado (formulários, APIs, banco de dados, filas, webhooks, autenticação, arquivos, estado compartilhado de UI/jogo), cheque cada risco aplicável e cubra os relevantes com teste:

1. **Duplo envio (double submit):** cliques rápidos repetidos ou POSTs duplicados são idempotentes ou bloqueados com segurança?
2. **Respostas fora de ordem (stale responses):** uma requisição lenta antiga pode sobrescrever um estado mais novo na UI ou no servidor? (Use `AbortController`, sequência ou checagem otimista.)
3. **Estado compartilhado atômico (check-then-write):** leitura + modificação + escrita em recurso compartilhado usa transação/operação atômica ou lida com conflito?
4. **Eventos/webhooks duplicados ou fora de ordem:** callbacks externos toleram reentrega, retry e chegada atrasada sem duplicar efeito?
5. **Limites e entradas hostis:** vazio, `null`/`undefined`, zero, negativo, último item, arredondamento monetário, fuso horário, duas abas simultâneas.

### Disciplina de Bug Fix

Para toda correção de bug:
1. **Provar a causa raiz** antes de editar o código (palpite não é causa).
2. **Identificar a lacuna de teste** (por que a suíte existente deixou passar).
3. **Escrever teste de regressão falhando primeiro** (Red), confirmar que falha pelo motivo certo, aplicar a correção mínima (Green) e manter integridade da suíte.

---

## 3. Segurança ao Finalizar Branch

- **Arquivos nunca commitados não são seus para apagar:** nada que apareça em `git status --porcelain` deve ser destruído com `rm`, `git clean`, `git stash`, `git restore` ou `git worktree remove --force` sem confirmação explícita do dono do repositório.
- **Nunca dar push na `main`** e **nunca executar `gh pr merge`**. O agente entrega o PR aberto, verificado e pronto para revisão humana.
- Antes do commit, conferir `git status` e `git diff --cached --stat` para garantir que nenhum arquivo temporário, segredo ou imagem descartável entrou no staged.

---

## 4. Evidência Visual Descartável em PRs (0 bytes no Git)

### Quando capturar

**Somente** quando a mudança alterar algo visível para o usuário final:
- Layout, estilização, CSS, responsividade, componentes de UI, formulários, modais, gráficos, telas ou saída visual relevante.
- **Não capturar** em mudanças puras de backend, docs, testes, CI ou refatoração interna sem mudança visual.

### Regras de captura

1. **Salve sempre fora do repositório Git** (ex.: `$env:TEMP\pr-evidence\` no Windows ou `/tmp/pr-evidence/` no Linux/macOS). Nunca commite prints de PR no repositório nem crie branch de evidências.
2. **Capture o estado "Antes" antes de editar** (em correções/ajustes visuais); em tela nova, capture o "Depois" (1 a 2 prints pontuais, sem excesso).
3. **Mesmo viewport e mesmo recorte** entre Antes e Depois, em resolução nativa `1x` (sem redimensionar distorcendo).
4. **Mostre inline direto no corpo do PR** — evite esconder imagens atrás de `<details>`, porque revisores tendem a pular o que está colapsado.
5. **Suba obrigatoriamente via `gh --attach` nativo (`gh >= 2.99`)** e apague os arquivos temporários logo após — **nunca substitua os prints anexados por uma descrição em texto** na seção `Evidência Visual`:

```bash
# Referencie os caminhos locais no arquivo pr-body.md:
# ![Antes](./antes.png)
# ![Depois](./depois.png)

gh pr create \
  --base main \
  --title "feat: <título curto em PT-BR>" \
  --body-file "/tmp/pr-evidence/pr-body.md" \
  --attach "/tmp/pr-evidence/antes.png#Antes" \
  --attach "/tmp/pr-evidence/depois.png#Depois"

# Após confirmar o PR criado, remova os arquivos temporários locais.
```

> O `gh --attach` envia as imagens direto para o CDN interno do GitHub (`user-attachments`) e reescreve automaticamente as referências `![alt](./arquivo.png)` no corpo do PR — **0 bytes commitados no Git**.
> Se o ambiente estiver com `gh < 2.99` (sem `--attach`), **nunca** commite na branch de código nem crie branch de evidências no repo: avise o usuário e ofereça atualizar o `gh` CLI ou anexar o print manualmente na interface do GitHub.

---

## 5. Padrão Obrigatório de PR (Sempre em PT-BR)

- **Título:** prefixo Conventional Commits + resumo direto em PT-BR:
  - `feat:` nova funcionalidade
  - `fix:` correção de bug
  - `chore:` manutenção, dependências, config, workflow
  - `docs:` documentação
  - `refactor:` refatoração sem mudança de comportamento
  - `test:` adição ou ajuste de testes
  - `ci:` integração contínua / automação
- **Corpo (sempre em UTF-8 sem BOM — no PowerShell 5.1, use `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))` em vez de `Set-Content -Encoding UTF8`):**

```markdown
**Tipo:** `feat` | `fix` | `chore` | `docs` | `refactor` | `test` | `ci`

## Resumo
- <o que mudou e por quê, em bullets curtos e diretos>

## Verificação e Testes
| Etapa | Comando | Resultado | Detalhes |
|---|---|---|---|
| Lint | `<comando>` | ✅ Passou | 0 erros |
| Typecheck | `<comando>` | ✅ Passou | 0 erros |
| Testes | `<comando>` | ✅ Passou | <N>/<N> testes passando |
| Build | `<comando>` | ✅ Passou | exit 0 |
| Code Review (subagente) | Revisão independente no diff | ✅ Aprovado | <achados corrigidos ou 0 achados> |

## Evidência Visual
<!-- Incluir esta seção SOMENTE quando houver mudança visível de front-end/UI. Subir via gh --attach e apagar temporários. -->
**Antes** — <1 frase do estado anterior>:
![Antes](./antes.png)

**Depois** — <1 frase do resultado>:
![Depois](./depois.png)

## Impacto e Reversão
- **Reversão:** fácil (porta de duas vias) / sensível (porta de uma via — explicar)
- **Raio de impacto:** <módulos/telas afetados ou "sem impacto em produção">
```
