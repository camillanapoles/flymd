# Summary 03-01 — Código morto removido do `renderMermaidSvg`

**Status:** complete · **Data:** 2026-12-29

## O que era

Dentro do laço de hash FNV-1a de `renderMermaidSvg`, um bloco de **139 linhas** de captura de input do
editor (`handleBeforeInput`, `rememberPrev`, `handleInput`) — declarado e nunca chamado, referenciando
nomes de outro escopo (`getEditor`, `isEditMode`, `openClose`, `closers`). Cola de merge.

## O que mudou

`src/main.ts`: −139 linhas (+2 de comentário) → 11.239 linhas. Comportamento idêntico por construção:
eram declarações de função locais ao corpo do laço, sem chamadas.

## Números

| Métrica | Antes | Depois |
|---|---|---|
| erros de tipo | 131 | **120** (−11, baseline regravado) |
| `npm test` | 13/13 | 13/13 |
| `npm run build` | verde | verde (36,9 s) |
| `main.ts` | 11.376 linhas | 11.239 |

## Próximo (backlog da fase)

`03-02`: triar as referências órfãs restantes (`_extGlobalOrder`, `_wysiwygAnchors`, `buildAnchors`,
`_nudgedCaretForThisRender`, `handleInput`, `notifySelectionChangeForPlugins`, `revertAllPreviews` em
`theme.ts`) — mesmo padrão, um sítio por vez, com `tsc` como rede.
