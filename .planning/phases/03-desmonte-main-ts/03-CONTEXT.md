# Phase 3 — Contexto: desmonte incremental do `src/main.ts`

**Discussão:** 2026-12-29 · **Requisitos:** CORE-01, CORE-02, CORE-03

## Ponto de partida (medido na Fase 2)

- `src/main.ts`: **11.376 linhas**, **72 dos 131 erros** de tipo do repositório.
- 21 erros `TS18047` (possivelmente `null`), 15 `TS2304` (nome inexistente), 5 `TS2448/2454` (uso antes
  da declaração) — todos em `main.ts`, quase todos sintoma de **código colado por merges ruins**.
- 13 testes cobrem markdown/exportadores/utilitários; **nada** cobre o editor, abas ou janelas.

## Regra de segurança da fase (decidida na discussão)

Não refatorar por estética. Cada incremento precisa ser **verificável sem testes de UI**:

1. O incremento tem de remover ou mover código cujo efeito seja demonstrável como **nulo** (ex.: função
   declarada e nunca chamada, referência a nome que não existe) **ou** vir acompanhado de teste.
2. `npm test` e `npm run build` verdes antes e depois, no mesmo commit.
3. `npm run typecheck` tem de **descer** (ratchet) — nunca subir.
4. Um incremento por PR, com o número de erros antes/depois no corpo.

## Backlog da fase (ordem por risco crescente)

| # | Incremento | Evidência | Risco |
|---|-----------|-----------|-------|
| 3.1 | remover código morto colado no laço de `renderMermaidSvg` | funções declaradas dentro de laço e nunca chamadas; 12 erros | **nulo** (feito) |
| 3.2 | triar referências órfãs (`_extGlobalOrder`, `_wysiwygAnchors`, `buildAnchors`, `_nudgedCaretForThisRender`, `handleInput`, `notifySelectionChangeForPlugins`, `revertAllPreviews`) | `TS2304` — nome não existe no módulo | baixo, mas exige ler cada sítio |
| 3.3 | corrigir TDZ das funções de plugin (`installPluginFromGit`, `activatePlugin`…) | `TS2448/2454` em `main.ts:10705-10713` | **feito** 2027-01-01 — 110→100, `TS2448/2454` zerados (`03-03-SUMMARY.md`) |
| 3.4 | `TS18047` (21): guardas de `null` no caminho de arquivo/salvamento | possivelmente `null` | médio (mexe em fluxo real) |
| 3.5 | `TS7016` (11): imports sem declaração | `@types/*` ausente + subcaminhos sem `.d.ts` | **feito** 2027-01-01 — 77→60 (`03-05-SUMMARY.md`) |
| 3.6 | `TS2307` (8): imports `?url`/`?worker`/`.css` | falta `vite/client` | **feito** 2027-01-01 — 60→52 (`03-06-SUMMARY.md`) |
| 3.7 | `TS2339` (10): propriedade inexistente | união de `RenderingContext`, API Tauri 2 e estreitamento `never` | **feito** 2027-01-01 — 52→42 (`03-07-SUMMARY.md`) |
| 3.8 | `TS2345` (10): argumento incompatível | chave i18n ausente, `string\|null` no recentes, literais de DPI, `MutationRecord` | **feito** 2027-01-01 — 42→31, revisado pela skill `code-review` (`03-08-SUMMARY.md`) |
| 3.9 | `TS2322/1345/2554/7006` (23) | forma (typed arrays, callbacks `void`, aridade) | **feito** 2027-01-01 — 31→7, achou bug real da ordenação da biblioteca (`03-09-SUMMARY.md`) |
| 3.10 | triar os 7 restantes (bug vs. aceito) | cada um individual | **feito** 2027-01-01 — 7→**0**, duplicação de `isLikelyLocalPath` corrigida e contrato de módulo do split blindado (`03-10-SUMMARY.md`) |
| 3.11 | extrair módulos coesos de `main.ts` (I/O de arquivo, abas, exportação) | 11k linhas | alto — **bloqueado até a Fase 4** dar rede de testes aos alvos (ver decisão) |

**Subtrilha de tipos encerrada em 3.10:** `tsc --noEmit` = **0**, baseline `0/0`. Próximo passo é a
**Fase 4 antecipada** (testes dos alvos de extração), conforme `DEC-20270101-f3-tipos-vs-extracao-f4`.
