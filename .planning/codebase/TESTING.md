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
| CI | **nenhum workflow roda `npm test`** hoje |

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

## Lacunas (ver `.planning/codebase/CONCERNS.md`)

1. `tsc --noEmit` não roda em nenhum script nem no CI.
2. Nenhum teste cobre os três modos de edição de ponta a ponta.
3. Exportadores (`pdf.ts`, `docx.ts`) sem teste de fumaça.
4. `webdavSync.ts` (149 KB) e `pluginHost.ts` (88 KB) sem teste — áreas de maior risco de regressão silenciosa.
5. Sem `npm test` em CI: regressão só aparece quando o mantenedor roda localmente.

## Estratégia recomendada (Fase 4 do roadmap)

- Manter `node --test` (não introduzir Vitest/Jest sem motivo forte).
- Para módulos puros de `src/core/`, exigir teste puro; para módulos que tocam Tauri, isolar via injeção de dependência antes de testar.
- Adicionar job `test` no `build.yml` e um workflow de PR rodando `npm test` + `npx tsc --noEmit`.
