# Summary 02-01 — Baseline verde medido e travado

**Status:** complete · **Data:** 2026-12-29

## Entregue

| Artefato | O que resolve |
|----------|---------------|
| `.planning/reports/BASELINE.md` | "verde" com número: 13 testes, 131 erros de tipo, build em 35 s, e como reproduzir |
| `scripts/ci/typecheck-guard.mjs` | ratchet: falha se o total de erros subir; lista arquivos que pioraram; `--update` explícito |
| `.github/gsd/typecheck-baseline.json` | baseline 131 erros · 24 arquivos · histograma por código |
| `policy.json` + `_task.yml` | `typecheck` deixou de ser "sinal" e passou a **bloquear** (por regressão) |
| `package.json` | `npm run typecheck` (ratchet) e `npm run typecheck:raw` (diagnóstico) |
| `AGENTS.md` §6.1 + DoD | comandos que realmente rodam, com tempos e o bootstrap do ambiente |

## Medições

- `npm test` → **13/13** verde, ~4 s
- `npm run typecheck` → **131 erros** em 24 arquivos, ~13 s (CI reportava 131 — contagem confere)
- `npm run build` → verde, ~35 s (`mermaid` 5,7 MB e `vendor` 2,3 MB acima de 1 MB)
- `npm run gsd:verify` → 16 ok

## Descobertas técnicas

- `npm ci` está quebrado neste ambiente (`Exit handler never called!`), sem instalar pacotes de fato.
  `pnpm@9 --node-linker=hoisted` instala em ~12 s e é o caminho documentado.
- 72/131 dos erros estão em `src/main.ts` (insumo direto da Fase 3).
- 15 erros `TS2304` apontam nomes inexistentes (`closers`, `isEditMode`, `getEditor`) — candidatos a
  código morto ou bug real, a triar na Fase 3.

## Dívidas

- Baseline ≠ zero: ratchet impede piorar, não conserta. Burn-down é a Fase 3, arquivo por arquivo,
  com `--update` no mesmo commit de cada redução.
- `cargo check` e `tauri android build` continuam fora do alcance local (WebKitGTK/NDK) — sinal no CI e
  escopo da trilha Android.
