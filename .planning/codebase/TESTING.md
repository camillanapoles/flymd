---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Testing

**Analysis Date:** 2026-12-29

## Infraestrutura atual

| Item | Estado |
|------|--------|
| Runner | `node --test tests/*.test.mjs` (Node test runner nativo) |
| Asserções | `node:assert/strict` |
| DOM | `jsdom` ^27 |
| TypeScript em teste | `typescript.transpileModule` + `node:vm.runInNewContext` (carrega `.ts` sem bundler) |
| Mocks de `require` | função `require` injetada no sandbox (ver `tests/editor-regressions.test.mjs`) |
| Cobertura | não configurada |
| CI | `npm test` roda em todo PR via **GSD · PR Gate** (task `test`, bloqueante). Medido em 2026-12-29: verde, ~17–27 s |

## Arquivos de teste

| Arquivo | Foco |
|---------|------|
| `tests/editor-regressions.test.mjs` | `imePatch.ts`, `core/editorInput.ts`, `core/headingIds.ts` — IME、colapso de seleção、âncoras de heading |
| `tests/library-regressions.test.mjs` | comparação de caminho / comportamento de biblioteca |
| `tests/table-plugin.test.mjs` | plugin de tabela do markdown-it |

## Como rodar

```bash
npm install
npm test                     # node --test tests/*.test.mjs
node --test tests/editor-regressions.test.mjs   # arquivo único
```

Build e checagens correlatas:

```bash
npm run build                # vite build (esbuild, sem type-check)
npx tsc --noEmit             # type-check real (strict), hoje fora do pipeline
npm run tauri:build          # build desktop completo (Rust)
```

## Baseline medido no CI (2026-12-29)

| Verificação | Resultado | Tempo |
|-------------|-----------|-------|
| `npm test` | ✅ verde (3 arquivos) | 17–27 s |
| `npm run build` | ✅ verde (vite) | 43–54 s (10 s quando reaproveitado) |
| `npx tsc --noEmit` | ❌ **131 linhas de erro** | ~25 s |
| `node scripts/gsd/verify.mjs` | ✅ verde (13–14 checagens) | 14–17 s |

O `typecheck` roda como **não bloqueante** (`policy.json`) até a Fase 2 fechar o baseline. A causa dos
erros está listada em `CONCERNS.md` #2; os primeiros 8 aparecem no comentário automático do PR.

## Lacunas (ver `.planning/codebase/CONCERNS.md`)

1. `tsc --noEmit` roda no CI, mas como aviso: **131 linhas de erro** de baseline.
2. Nenhum teste cobre os três modos de edição de ponta a ponta.
3. Exportadores (`pdf.ts`, `docx.ts`) sem teste de fumaça.
4. `webdavSync.ts` (149 KB) e `pluginHost.ts` (88 KB) sem teste — áreas de maior risco de regressão silenciosa.
5. Sem `npm test` em CI: regressão só aparece quando o mantenedor roda localmente.

## Estratégia recomendada (Fase 4 do roadmap)

- Manter `node --test` (não introduzir Vitest/Jest sem motivo forte).
- Para módulos puros de `src/core/`, exigir teste puro; para módulos que tocam Tauri, isolar via injeção de dependência antes de testar.
- Adicionar job `test` no `build.yml` e um workflow de PR rodando `npm test` + `npx tsc --noEmit`.
