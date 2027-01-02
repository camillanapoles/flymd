---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Concerns / Riscos

**Analysis Date:** 2026-12-29
**Prioridade:** P0 = bloqueia trabalho seguro · P1 = risco alto · P2 = dívida relevante · P3 = higiene

| # | Prio | Concern | Evidência | Encaminhamento |
|---|------|---------|-----------|----------------|
| 1 | P0 | `src/main.ts` com 477.789 bytes (≈13k linhas) concentra boot, UI e regras de negócio | `wc -c src/main.ts` | Fase 3 — extração incremental por domínio, um domínio por plano |
| 2 | P0 | `tsc --noEmit` acusa **131 linhas de erro** e não está no pipeline (build é só esbuild) | medido no CI em 2026-12-29 (`gsd-log-typecheck`); exemplos: `src/core/htmlPasteImages.ts:174` (`Uint8Array` → `BlobPart`), `src/exporters/pdf.ts:202` (`getImageData` em `RenderingContext`), `src/extensions/extensionsPanel.ts:600-616` (`host` possivelmente nulo), `html2pdf.js` sem declaração de tipo | Fase 2 — baseline triado e `typecheck` passa a **bloquear** (`policy.json`) |
| 3 | P1 | Cobertura de teste fina (3 arquivos) — **mas desde 2026-12-29 o `npm test` roda em todo PR** (gate por blocos) e está verde | `pr-gate.yml` · task `test` | Fase 4 — ampliar cobertura (fumaça de modos e exportadores) |
| 4 | P1 | Áreas críticas sem teste: `webdavSync.ts` (149 KB), `pluginHost.ts` (88 KB), `wysiwyg/v2/index.ts` (106 KB), `exporters/pdf.ts` | lista de tamanhos | Fases 3 e 4 |
| 5 | P1 | `panic = "abort"` + config de release sensível a performance sem benchmark registrado | `src-tauri/Cargo.toml` | Fase 2 — registrar baseline de boot (medido) |
| 6 | P1 | **Sincronização WebDAV pode apagar dados** — *mitigado em 2027-01-01*: listagem vazia com manifesto cheio agora aborta a rodada (`webdavPlanRules.isSuspiciousEmptyRemote`) | `tests/webdav-plan-rules.test.mjs`, `.planning/decisions/2027-01-01-*` | Fase 4 — teste de regressão do gate de sessão |
| 7 | P2 | Divergência de versão de Node: dev 22, CI 20, gsd-core pede 24 (`EBADENGINE`) | workflows + instalação do gsd-core | Fase 5 — `engines` + alinhamento |
| 8 | P2 | `assetProtocol.scope.allow` inclui `"**"` (acesso irrestrito) e `csp: null` no `tauri.conf.json` | `src-tauri/tauri.conf.json` | Fase 5 — revisão de hardening |
| 9 | P2 | Licença inconsistente: `package.json` = `LicenseRef-flyMD-NC-1.0`, README = badge GPL-3.0 | `package.json`, `README.md` | Fase 5 — decisão do mantenedor e ajuste de textos |
| 10 | P2 | `ROADMAP.md`/`ROADMAP.en.md` têm 88 KB cada e são changelog puro, sem roadmap de produto | `wc -c ROADMAP*.md` | v2 (`HYG-02`) |
| 11 | P2 | Sem lint/format (ESLint/Prettier/rustfmt/clippy) → estilo heterogêneo em arquivos grandes | ausência de configs | Fase 5 (avaliar custo/benefício em arquivos de 100 KB+) |
| 12 | P3 | `.gitignore` com dezenas de entradas pessoais, duplicatas e até `.gitignore` listado dentro dele | `.gitignore` | v2 (`HYG-01`) |
| 13 | P3 | `jsx: react-jsx` no `tsconfig.json` sem React no projeto (herança de template) | `tsconfig.json` | Fase 5 — remover |
| 14 | P3 | `dist/` não é versionado, mas `index.json` (marketplace) é editado manualmente sem validação de schema | `index.json`, `schema2.json` | v2 — validar `index.json` contra `schema2.json` em CI |
| 22 | P2 | **PDF sem teste estrutural**: `src/exporters/pdf.ts` depende de `html2canvas` (canvas real) e não roda em `node --test`; hoje só há teste de fronteira (importa sem DOM, rejeita rápido). Critério 2 do ROADMAP fica meio fechado | `tests/exporters-smoke.test.mjs` (casos 6-7) · `04-03-SUMMARY.md` | Fase 4/5 — job headless (Chromium) no CI **ou** extrair a preparação de DOM do PDF para função pura testável |
| 21 | P3 | `tsconfig` compila com `lib: ES2020` mas o app roda em WebView2/WebKitGTK modernos: APIs ES2021+ (ex.: `replaceAll`) precisam de workaround e o `tsc` recusa | `tsconfig.json` · `src/ui/aboutOverlay.ts` (03-10) | Fase 5 — avaliar bump de `lib`/`target` e rodar o typecheck |
| 19 | **P1** | **Dano de merge acumulado em `src/main.ts`**: blocos de código colados no lugar errado (139 linhas dentro do laço de hash do Mermaid, funções de outro escopo), gerando erros de tipo e trechos inalcançáveis | `.planning/phases/03-desmonte-main-ts/` · `npx tsc --noEmit` | Fase 3 (03-02…03-05) |
| 20 | P2 | **Risco residual WebDAV**: listagem **parcial** (200 com subconjunto) ainda pode apagar locais omitidos; guarda atual só cobre vazio | `src/extensions/webdavPlanRules.ts` + adendo da decisão | próximo ciclo: heurística de proporção (faltando > 50% do manifesto ⇒ abortar) |
| 16 | **P1** | **Trilha Android congelada**: último APK `android-v0.1.6` em 2026-01-16; o app mobile vive numa branch `android` divergente (141 à frente / 364 atrás do `main`, 82 arquivos) que o fork nem possui | investigação completa em `.planning/reports/ANDROID-APK.md` · `gh api repos/flyhunterl/flymd/compare/main...android` | Fase 5 / spike — decidir entre reviver a trilha ou recomeçar mobile sobre a `main` |
| 17 | P2 | README anuncia "安卓版（Beta）" mas não há APK novo desde jan-2026 (promessa sem entrega) | `README.md` + releases upstream | corrigir texto até a trilha voltar (ou marcar como congelada) |
| 18 | P2 | ~~Release Android depende de segredo e o keystore é gitignored~~ — **endereçado em 2027-01-02**: `android-build.yml` aceita keystore em base64 (`ANDROID_KEYSTORE_BASE64`) e, sem ele, o release avisa (`::warning::`) e segue não assinado; debug continua o caminho de fork | `.github/workflows/android-build.yml` · `05-01-SUMMARY.md` | fechar quando um APK assinado for gerado no runner |
| 15 | P3 | `.claude/` gitignored: a instalação do gsd-core não é versionada (por design), então um clone limpo não tem os comandos | `.gitignore` | Mitigado por `docs/gsd/INSTALACAO.md` + `npm run gsd:verify` |

## Regra de governança associada

Nenhum item P0/P1 pode entrar em `Execute` sem plano (`PLAN.md`) que declare arquivos modificados e
critério de verificação. Ao fechar um item, atualize esta tabela e registre a decisão em
`.planning/PROJECT.md` (Key Decisions) + `.planning/STATE.md`.
