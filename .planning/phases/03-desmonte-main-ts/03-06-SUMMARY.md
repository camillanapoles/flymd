# Incremento 3.6 — `TS2307` (módulos não encontrados)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Risco:** baixo (só declaração de tipo)
**Resultado:** `tsc` **60 → 52** · `TS2307` **8 → 0** · `npm test` 25/25 · `build` verde

## A causa era uma só (e clássica de Vite)

| Import | Sítios | Por que o TS não acha |
|---|---|---|
| `katex/dist/katex.min.css` | 4 | `.css` não é módulo TS — quem declara é `vite/client` |
| `pdfjs-dist/build/pdf.worker.min.mjs?worker` | 3 | sufixo `?worker` do Vite |
| `../../good.png?url` | 1 | sufixo `?url` do Vite |

O projecto nunca teve `src/vite-env.d.ts`. O arquivo agora existe com
`/// <reference types="vite/client" />` — a fonte oficial das declarações de `*.css`, `*?url`,
`*?worker`, `*?inline` e `import.meta.env`, já presente em `node_modules` (sem dependência nova).

## Verificação (mesmo commit)

| Gate | Antes | Depois |
|---|---|---|
| `npx tsc --noEmit` | 60 | **52** |
| `TS2307` | 8 | **0** |
| `npm test` | 25/25 | **25/25** |
| `npm run build` | verde | **verde** (35,7 s) |

## Fase 3 acumulada

`110 → 52` (**−53%**) em quatro incrementos, cada um com `test`+`build` verdes e baseline ratchetada.
Restante por código: `TS2339` 10, `TS2345` 10, `TS2322` 8, `TS7006` 8, `TS1345` 6, `TS2554` 5, …
