---
gsd_state_version: '1.0'
status: planning
progress:
  total_phases: 7
  completed_phases: 4
  total_plans: 9
  completed_plans: 9
  percent: 60
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-29)

**Core value:** abrir e editar Markdown em milissegundos, offline, sem perder dados.
**Current focus:** Phase 2 — Baseline verde

## Current Position

Phase: 3 of 7 (Desmonte incremental do main.ts) — subtrilha de tipos **encerrada** (03-03…03-10)
Plan: 04-01 concluído (Fase 4 aberta)
Status: Fase 3 (tipos) **encerrada** em 0/0; Fase 4 em andamento — 4.1 e 4.2 feitos, próximo 4.3 (fumaça dos exportadores PDF/DOCX, fecha o critério 2 do ROADMAP); 3.11 (extração) só depois
Last activity: 2027-01-02 — 05-01: APK é construído no GitHub Actions **da trilha** (`lane=fork/android`), 35 actions pinadas por SHA, timeouts, keystore base64 com fallback e 7 guardas em `tests/workflows.test.mjs` (68/68). Antes:  2027-01-01 — 04-03 executado: fumaça dos exportadores (DOCX com ZIP real e altChunk caracterizado; PDF só de fronteira, CONCERNS #22), testes 54→61. Antes: 04-02 executado: caminho do documento (`getParentDir`/`getPathName`/`isMarkdownLikeDocPath`) em `core/docPath.ts`, `main.ts` 11.175→11.161, 7 testes de borda (54/54); 4.1 (links do preview) já mesclado

Progress: [██████░░░░] 60%

## Performance Metrics

**Velocity:**
- Total plans completed: 5
- Average duration: ~15 min
- Total execution time: ~1.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 4 | ~60 min | ~15 min |
| 1.1 | 1 | ~40 min | ~40 min |
| 1.2 | 1 | ~45 min | ~45 min |
| 2 | 1 | ~50 min | ~50 min |
| 3 | 2 | ~50 min | ~25 min |

**Recent Trend:**
- Last 5 plans: 4 concluídos (bootstrap único)
- Trend: Stable (baseline inicial)

## Accumulated Context

### Decisions

- [Phase 1.1]: CI decide por **conteúdo** (SHA256 por bloco), não por caminho nem por commit: task só roda se o insumo mudou; resultado verde é cacheado pela própria chave de insumo e reaproveitado.
- [Phase 1.1]: `typecheck` e `rust` entram como **não bloqueantes** (`policy.json`), porque o repositório não tem baseline verde desses dois; passam a bloquear quando a Fase 2 fechar.
- [Hooks 2027-01-01]: ciclo fechado nas duas pontas — `npm run gsd:pr` (pré-PR, gera handoff) e `npm run gsd:post-pr` (pós-merge: sincroniza main, refaz handoff, **roda a abertura**), cada um com git hook (`pre-push`, `post-merge`).
- [Hooks 2027-01-01]: `gsd:env` virou runner declarativo de hooks; agora inclui `memory` (handoff fresco vs. código + relatório do APK reprodutível + `codebase/` + `ROADMAP` + `todos/`) e existe o hook de pré-PR `npm run gsd:pr` (+ `.git/hooks/pre-push`) que **gera o handoff consumido pela abertura**.
- [Execução 2027-01-01]: `ANDROID-APK.md` reescrito com `R1…R13` — cada afirmação cita o comando que a reproduz, e `repro-check.mjs` cobra isso no hook e no `verify` (E9).
- [Fase 4 / 04-01 2027-01-01]: primeiro alvo extraído **com** rede — links do preview em `src/core/previewLinks.ts`; a dependência escondida (`currentFilePath` lido por dentro do `normalizePreviewFsPath`, herdada pelo `fileUrlToPreviewPath`) virou parâmetro explícito `preferBackslash`. Teste caracteriza, não "melhora": `isPreviewHashLink` é prefixo (`#a#b` passa) e isso está travado + registrado como Nit.
- [Fase 3 / 03-10 2027-01-01]: `tsc --noEmit` = **0** (7→0). Dois achados estruturais: `isLikelyLocalPath` existia **duas vezes** (cópia solta em `main.ts` + a canônica em `core/pathUtils.ts`) e `sourcePreviewSplit.ts` não era módulo (`TS2306`) apesar de ser carregado por efeito colateral — o `catch` só fazia `console.warn`, então qualquer falha sumiria com a view dividida calada. Os outros 5 eram ruído de `lib`/overload, resolvidos sem `as any` amplo. Guardas em `tests/typecheck-triage.test.mjs` (falham no código antigo: 4 de 7).
- [Fase 3 / 03-09 2027-01-01]: `TS2322/1345/2554/7006` zerados (31→7) e **bug real**: `getLibrarySort`/`setLibrarySort` chamados sem o `store` → preferência de ordenação nunca era lida nem gravada; guarda de sítio de chamada falha no código antigo.
- [Plano 2027-01-01]: decisão `DEC-20270101-f3-tipos-vs-extracao-f4` — subtrilha de tipos encerra em 3.10 (triagem) e a Fase 4 (rede de testes) é antecipada para antes da extração; ROADMAP atualizado.
- [Fase 3 / 03-08 2027-01-01]: `TS2345` 10→0 — `t('search.title')` era **chave de i18n inexistente** (tooltip sem texto), `pushRecent` recebia `string|null`, literais de DPI viraram `PhysicalSize/PhysicalPosition` (serialização verificada idêntica) e `MutationRecord`→`ViewMutationRecord`; revisão pela skill `code-review` registrada (sem revisor independente disponível).
- [Fase 3 / 03-07 2027-01-01]: `TS2339` 10→0 — união `RenderingContext` (pdf), `Webview.openDevtools` inexistente no Tauri 2 (atalho F12 morto) e `never` do CFA em `let` de módulo/callback; types 110→42.
- [Fase 3 / 03-06 2027-01-01]: `TS2307` 8→0 — `src/vite-env.d.ts` com `vite/client` (css, `?url`, `?worker`); types 110→52.
- [Fase 3 / 03-05 2027-01-01]: `TS7016` 11→0 — `@types/markdown-it|js-yaml|markdown-it-footnote` instalados (não shims) e `src/types/vendor-subpaths.d.ts` para mermaid `.mjs`, katex/mhchem e bundle html2pdf; types 110→60 acumulado.
- [Fase 3 / 03-04 2027-01-01]: `TS18047` 21→0 (narrowing perdido em closures/`let` de módulo) e remoção de 15 linhas inalcançáveis depois de `return` em `main.ts`; types 110→77 acumulado.
- [Fase 3 / 03-03 2027-01-01]: o IIFE de boot referenciava o host de plugins antes da desestruturação do fim do módulo (funcionava só pela microtask do `await`, escondido por `catch {}`); virou `initExtensionsPanelHost()` + `await` explícito e o catch agora loga. Types 110→100.
- [Execução 2027-01-01]: decisão T1 do WebDAV **executada** — regras puras extraídas (`src/extensions/webdavPlanRules.ts`), guarda anti-perda implementada (listagem vazia + manifesto cheio ⇒ aborta) e 13 testes de caracterização; caminho de perda documentado antes de ser fechado.
- [Execução 2027-01-01]: risco residual registrado em `CONCERNS.md` #20 — listagem **parcial** ainda pode apagar omitidos; mitigação (heurística de proporção) fica para o próximo ciclo, sem evidência de campo ainda.
- [Julgamento 2027-01-01]: dúvida real se resolve **por escrito** e com juiz: tiers T0/T1/T2, rubrica ponderada, contra-argumento obrigatório e gatilho de revisão (`docs/gsd/JULGAMENTO.md`). Registro em `.planning/decisions/`, validado no `verify` (J1) e reentrando no digest como P1 quando a revisão vence.
- [Julgamento 2027-01-01]: 12 skills de `conorbronsdon/agent-skills` vendorizadas (decisão, avaliação, revisão, saúde, ssot, reconcile, recover); as de domínio de conteúdo ficaram de fora por não servirem ao processo — política registrada no `environment.json`.
- [Julgamento 2027-01-01]: decisão T1 registrada — **WebDAV (P1, risco de dados) antes da dívida de tipos**, com primeiro passo sendo *teste de caracterização* timeboxed; se a guarda se mostrar correta, volta para 03-03 no mesmo ciclo (`.planning/decisions/2027-01-01-webdav-p1-vs-typecheck.md`).
- [Ambiente 2026-12-30]: dependências do agente **não** ficam implícitas: `.github/gsd/environment.json` registra motor GSD + skills vendorizadas (com hash) e `scripts/gsd/bootstrap-env.mjs --check` reprova sessão mal configurada. O que é contrato vive no Git; o que é binário é reconstruído por script.
- [Ambiente 2026-12-30]: a skill `session-management` (conorbronsdon/agent-skills, MIT) é vendorizada em `skills/` e instalada em `.claude/skills/` — seu `/end` foi convertido em `scripts/gsd/cycle-digest.mjs` operando sobre `.planning/` (sem duplicar estado).
- [Phase 3]: incremento só entra se o efeito for **demonstrável como nulo** (função nunca chamada, nome inexistente) **ou** vier com teste — porque não existe teste de UI para segurar regressão no `main.ts`.
- [Phase 3]: a dívida de tipo é tratada por **sítio**, com `tsc` como rede: cada remoção/correção regrava o baseline no mesmo commit (131 → 120 no primeiro incremento).
- [Phase 2]: `npm ci` **não** é confiável em todos os ambientes (bug `Exit handler never called!`, deixa `node_modules` vazio). O caminho documentado passa a ser `corepack pnpm@9 install --node-linker=hoisted` — e o linker *hoisted* é obrigatório (o estrito gera ~106 erros falsos de módulo).
- [Phase 2]: `typecheck` virou **ratchet bloqueante**: 131 erros pré-existentes em `.github/gsd/typecheck-baseline.json`; qualquer aumento reprova o PR, redução exige `--update` no mesmo commit. Zero erros é meta da Fase 3, não pré-requisito dela.
- [Phase 2]: 72 dos 131 erros estão em `src/main.ts`; 15 são `TS2304` (nomes inexistentes: `closers`, `isEditMode`, `getEditor`) e 21 são `TS18047` (possivelmente `null`) — insumo direto do desmonte da Fase 3.
- [Phase 1.2]: **duas trilhas, um processo, dois planejamentos** — `main` manda no escopo/funcionalidade; `fork/android` manda na entrega Android (build, APK, mobile). A governança é compartilhada e sincronizada; `.planning/{PROJECT,REQUIREMENTS,ROADMAP,STATE,phases}` é por trilha.
- [Phase 1.2]: a trilha Android recebe a governança como **commit aplicável** (`.planning/handoff/fork-android/gsd-port.patch`), validado por `git apply --check` + árvore idêntica + `verify.mjs` verde — não por cópia manual.
- [Phase 1.2]: divergência entre trilhas entra no CI por número (`divergence.mjs`, limites em `policy.json` → `lanes`: behind ≤ 50, conflito ≤ 60 arquivos, `src/main.ts` ≤ 100 linhas). Hoje: **behind 367, conflito 57, `src/main.ts` 8.714 linhas** — dois limites já violados, o que é a dívida real a pagar na trilha Android.
- [Investigação 2026-12-29]: o APK Android parou por **abandono de trilha**, não por falha de CI — o app mobile vive numa branch `android` do upstream (último commit/release `android-v0.1.6` em 2026-01-16) que divergiu do `main` e não existe neste fork. Decisão: tratar como requisito de Fase 5 (TOOL-02) com spike antes de prometer prazo; relatório em `.planning/reports/ANDROID-APK.md`.
- [Phase 1.1]: merge automático é **opt-in** (label `gsd:automerge`) com `--match-head-commit`, para não mesclar um SHA diferente do avaliado.

- [Phase 1]: governança vive em `AGENTS.md` (raiz, versionado) porque `.claude/` é gitignored neste repositório.
- [Phase 1]: instalação do gsd-core é híbrida — `--claude --local` (repo) + `--claude --global` (home) — sem vendorizar o motor no Git.
- [Phase 1]: via rápida (equilibrada) permitida para correções pequenas, com registro retroativo obrigatório em `STATE.md`/`todos/`.

### Pending Todos

- [ ] Registrar baseline mensurado de boot antes da Fase 3 (ver `CONCERNS.md` #5)
- [ ] Decidir licença definitiva (`CONCERNS.md` #9)

### Blockers/Concerns

- [Phase 2] ~~`tsc --noEmit` acusa 131 linhas de erro~~ — **resolvido**: baseline em **0/0** desde 03-10 (2027-01-01). O guard `typecheck` agora reprova **qualquer** erro novo.
- [Phase 3] Extração de `main.ts` sem rede de testes nos pontos tocados é arriscada: cada plano precisa de teste antes — é exatamente o que a **Fase 4 antecipada** resolve antes do 3.11 (decisão `DEC-20270101-f3-tipos-vs-extracao-f4`).
- [Automação] `pr-monitor.yml` e `blocks-lock.yml` só ficam acionáveis (dispatch/schedule) **depois de entrarem na `main`** — workflows sem gatilho `pull_request`/`push` não são registrados a partir de branch.

## Deferred Items

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| Higiene | `.gitignore` consolidado (HYG-01) | Deferred | 2026-12-29 | v2 |
| Docs | Separar changelog de roadmap (HYG-02) | Deferred | 2026-12-29 | v2 |
| Legal | THIRD-PARTY-NOTICES regenerado (HYG-03) | Deferred | 2026-12-29 | v2 |

## Session Continuity

Last session: 2026-12-29 15:10
Stopped at: Phase 1.1 validada no CI — gate verde, reuso 3/4 tasks comprovado, baseline de tipos medido (131 linhas)
Resume file: None
