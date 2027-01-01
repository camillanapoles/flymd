# Incremento 3.7 — `TS2339` (propriedade inexistente)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Risco:** baixo/médio
**Resultado:** `tsc` **52 → 42** · `TS2339` **10 → 0** · `npm test` 25/25 · `build` verde

## Três famílias distintas

| # | Sítios | Sintoma | Causa real | Correção |
|---|---:|---|---|---|
| A | 1 | `ctx.getImageData` não existe em `RenderingContext` | `getContext('2d', {…} as any)` **quebra a resolução de overload**: o retorno vira a união `RenderingContext` | cast do retorno para `CanvasRenderingContext2D \| null` (o tipo real) |
| B | 2 | `Webview.openDevtools` não existe | **a API não existe no `@tauri-apps/api` 2.x** — a chamada era `no-op` silencioso e o atalho F12 **nunca funcionou** | helper `openWebviewDevtools()` com chamada opcional + doc do porquê |
| C | 7 | `Property 'x' does not exist on type 'never'` | TS 5.4+: `let` de módulo (**ou** variável atribuída só dentro de callback) é estreitado ao valor **da inicialização** — `null`. `if (x)` então produz `never` | reafirmar o tipo no ponto de uso (`const st = store as Store \| null`) ou trocar atribuição-em-callback por coleta em array |

## Detalhe do grupo C (o mais instrutivo)

```ts
let store: Store | null = null            // atribuído só dentro de funções
if (store) { await store.get('x') }       // TS: store é `null` → `if (store)` ⇒ never
```

O mesmo padrão em `updateFirstLinkLabel`: `let target = null` preenchido **dentro** do callback de
`descendants()` — o CFA não vê a atribuição, então `if (!target) return` deixava `target: never`.
Trocado por `achados.push(...)` + `const target = achados[0]`: mesmo efeito, tipado, sem cast.

## Verificação (mesmo commit)

| Gate | Antes | Depois |
|---|---|---|
| `npx tsc --noEmit` | 52 | **42** |
| `TS2339` | 10 | **0** |
| `npm test` | 25/25 | **25/25** |
| `npm run build` | verde | **verde** (35,7 s) |

## Achado de produto (não é só tipo)

O atalho **F12 / Ctrl+Shift+I** de DevTools estava morto desde a migração para Tauri 2: chamava um
método inexistente dentro de `try/catch`. Agora ele tenta a API se existir (builds futuros) e não finge
que funcionou. Abrir DevTools hoje = menu/atalho nativo do WebView.

## Fase 3 acumulada

`110 → 42` (**−62%**) em cinco incrementos. Restante: `TS2345` 10, `TS2322` 8, `TS1345` 6, `TS2554` 5.
