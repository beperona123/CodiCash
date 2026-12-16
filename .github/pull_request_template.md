**Tipo:** `feat` | `fix` | `chore` | `docs` | `refactor` | `test` | `ci`

## Resumo
-

## Verificação e Testes
| Etapa | Comando | Resultado | Detalhes |
|---|---|---|---|
| Skills | `python scripts/sync_skills.py --check` | ⬜ | |
| Lint | `node scripts/gate.mjs --only lint` | ⬜ | |
| Typecheck | `node scripts/gate.mjs --only typecheck` | ⬜ | |
| Testes (Frontend) | `npm --prefix frontend test` | ⬜ | |
| Testes (Backend) | `npm --prefix backend test` | ⬜ | |
| Build | `node scripts/gate.mjs --only build` | ⬜ | |
| Code Review (subagente) | Revisão independente no diff | ⬜ | |

## Evidência Visual
<!-- Manter esta seção SOMENTE se houver mudança visível de front-end/UI.
     Subir prints fora do Git via `gh pr create --attach` e apagar temporários após abrir o PR. -->

## Impacto e Reversão
- **Reversão:** fácil (porta de duas vias) / sensível (porta de uma via)
- **Raio de impacto:**
