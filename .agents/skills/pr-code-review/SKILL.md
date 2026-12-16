---
name: pr-code-review
description: Revisão independente de diff em PT-BR focada em bugs, segurança, concorrência/idempotência, testes faltando, código enxuto (anti-overengineering) e aderência à spec.
---

# Code Review Independente (PT-BR)

Revise a mudança como o desenvolvedor sênior que será acionado quando ela quebrar.
Ordem de importância: **correto, seguro, aguenta carga real, testado, rápido, enxuto**.

> **Regra de independência:** rode em um subagente com contexto limpo e **não altere nenhum arquivo** — apenas leia o diff, leia o código conectado e devolva os achados para o agente principal corrigir.

## 1. Entenda primeiro

- Leia o diff completo (`git diff --merge-base <base>`), arquivos não rastreados e commits (`git log <base>..HEAD --oneline`).
- Leia os callers de cada função alterada, as funções chamadas, os testes e o `AGENTS.md`.
- Rastreie o fluxo real: entrada de dados, validação, persistência e saída.

## 2. Eixos de revisão

1. **Bug:** resultado errado, crash, edge case esquecido (vazio, zero, negativo, último item, arredondamento monetário, fuso horário), caller quebrado pela mudança.
2. **Risco:** segurança (injeção, segredos, falta de validação na borda, auth/permissão), perda de dados (erros engolidos, escrita fora de ordem, falta de transação).
3. **Concorrência e idempotência:** duplo envio, race condition *check-then-write*, respostas fora de ordem, callbacks duplicados, N+1 ou estado compartilhado inseguro.
4. **Teste faltando:** lógica nova arriscada ou correção de bug sem teste que falhe quando ela quebrar.
5. **Velocidade:** lentidão real ou trabalho repetido desnecessariamente em loop crítico.
6. **Enxuto (anti-overengineering):** código morto (`delete`), helper já existente não reusado (`reuse`), dependência nova para poucas linhas (`stdlib`), abstração sem necessidade real (`yagni`), duplicação (`merge`) ou função misturando responsabilidades (`split`).
7. **Aderência ao escopo e padrões:** requisitos faltando, *scope creep* (mudanças não pedidas) ou violação das regras do `AGENTS.md`.

## 3. Regra de prova

- **Todo achado exige um caso concreto** ("esta entrada/situação leva a este resultado errado"). Sem caso concreto, não há achado.
- Releia as linhas antes de reportar para confirmar que o problema realmente existe.
- Proponha a menor correção que resolve. Sem implicância de gosto pessoal nem "considere".

## 4. Formato da saída (em PT-BR direto)

Comece com `O que esta mudança faz:` em 2 a 3 frases.

Agrupe os achados (pule grupos vazios) com numeração contínua:
- **Obrigatório corrigir:** bug, segurança, perda de dados, race condition ou requisito quebrado.
- **Recomendado corrigir:** código arriscado sem teste, lentidão real, duplicação ou overengineering/scope creep.
- **Opcional:** pequenos ganhos de clareza ou desempenho.

Para cada achado (`arquivo:Lxx-yy`):
- **O que é:** contexto em 1 frase.
- **Problema:** caso concreto de falha ou excesso.
- **Correção:** menor mudança que resolve.
- **Se pularmos:** impacto real.

Finalize com:
- `Veredito: Aprovado.` ou `Veredito: corrigir <números> antes do PR Gate.`
- `Não verificado:` 1 linha se algo relevante não pôde ser checado.
