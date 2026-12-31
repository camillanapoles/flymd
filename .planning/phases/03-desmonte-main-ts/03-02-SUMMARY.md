# Summary 03-02 — Referências órfãs eliminadas

**Status:** complete · **Data:** 2026-12-30

## Resultado

- 5 chamadas/atribuições mortas removidas (2 listeners de input, notificação de seleção, tabela de
  âncoras, `revertAllPreviews` fora de escopo) e 2 símbolos declarados (`_extGlobalOrder`,
  `_nudgedCaretForThisRender`).
- **Comportamento:** nenhum caminho vivo foi alterado. Todos os trechos removidos lançavam
  `ReferenceError` dentro de `try/catch` — ou seja, já não faziam nada.
- O nudge de caret passa a respeitar "uma vez por render" (era o comentário original no código e agora
  é verdade), com reset explícito em `renderPreview`.

## Números

| Métrica | Antes | Depois |
|---|---|---|
| erros de tipo | 120 | **110** (−10, baseline regravado) |
| `npm test` | 13/13 | 13/13 |
| `npm run build` | verde | verde (37,3 s) |

## Próximo

`03-03`: TDZ das funções de plugin (`main.ts:10705-10713`); depois `03-04` (21 `TS18047`).
