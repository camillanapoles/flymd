# Requirements: flymd

**Defined:** 2026-12-29
**Core Value:** abrir/editar Markdown em milissegundos, offline, sem perder dados.

## v1 Requirements

Requisitos do milestone atual (v1.5.0). Cada um mapeia para uma fase do `ROADMAP.md`.

### Governança (GOV)

- [x] **GOV-09**: O mesmo contrato de processo vale nas **duas trilhas** (`main` e `fork/android`), com planejamento separado por trilha e autoridade de escopo na `main`
- [x] **GOV-01**: Toda atividade no repositório segue o laço GSD (Discutir → Planejar → Executar → Verificar → Entregar) registrado em `.planning/`
- [x] **GOV-02**: `AGENTS.md` na raiz define as regras obrigatórias e é lido por qualquer agente (Claude Code, Codex, Cursor, Copilot, Arena)
- [x] **GOV-03**: Existe um verificador executável (`npm run gsd:verify`) que falha quando os artefatos de planejamento estão inconsistentes
- [x] **GOV-04**: Existe uma via rápida documentada para correções pequenas, sem perder o registro retroativo em `STATE.md`/`todos/`
- [x] **GOV-05**: `.planning/STATE.md` é atualizado ao fim de cada atividade, com posição, decisões e bloqueios
- [x] **GOV-06**: O CI é montado em blocos reutilizáveis e só executa o que mudou, decidido por SHA256 dos insumos
- [x] **GOV-07**: Resultado verde de uma task é cacheado por SHA256 dos insumos e reaproveitado (reuso comprovado, sem reexecução)
- [x] **GOV-08**: Existe monitor contínuo de PRs (dashboard, recuperação de falhas) e merge automático opt-in, mantendo o ciclo GSD visível

### Baseline técnico (BASE)

- [x] **BASE-01**: `.planning/codebase/` descreve stack, arquitetura, estrutura, convenções, testes, integrações e riscos do código atual
- [x] **BASE-02**: `npm test` e `npm run build` são pré-requisitos verdes antes de qualquer `Execute` de fase
- [x] **BASE-03**: Riscos priorizados (arquivos monólito, ausência de testes em áreas críticas) registrados em `CONCERNS.md`

### Núcleo (CORE)

- [ ] **CORE-01**: `src/main.ts` reduzido de forma incremental, extraindo no máximo um domínio por plano, com comportamento idêntico
- [ ] **CORE-02**: Cada extração de domínio entra acompanhada de teste de regressão que falharia antes da mudança
- [ ] **CORE-03**: Nenhuma regressão no tempo de boot (medição antes/depois registrada no plano)

### Qualidade (QUAL)

- [ ] **QUAL-01**: Os três modos (código, leitura, WYSIWYG) têm teste de regressão de comportamento básico
- [ ] **QUAL-02**: Exportadores PDF/DOCX têm teste de fumaça verificando estrutura de saída
- [ ] **QUAL-03**: `npm test` roda em CI em todo pull request

### Toolchain (TOOL)

- [ ] **TOOL-01**: Versão de Node/npm declarada em `engines` e alinhada entre CI e desenvolvimento
- [ ] **TOOL-02**: Build Android documentado e reproduzível a partir de `BUILD_ANDROID.md`
- [x] **TOOL-04**: A divergência entre as trilhas é medida por número (`scripts/ci/divergence.mjs` + `divergence.yml`) e vira issue quando estoura o limite
- [ ] **TOOL-03**: Divergência de licença (`package.json` NC vs. badge GPL-3.0 no README) resolvida

## v2 Requirements

Adiado, fora do milestone atual.

### Higiene (HYG)

- **HYG-01**: `.gitignore` consolidado (hoje tem dezenas de entradas de arquivos pessoais e duplicatas)
- **HYG-02**: `ROADMAP.md`/`ROADMAP.en.md` (88 KB cada) separados em histórico de releases + roadmap de produto
- **HYG-03**: `THIRD-PARTY-NOTICES.md` regenerado e verificado contra as dependências reais

## Out of Scope

| Feature | Reason |
|---------|--------|
| Servidor/backend próprio | Produto é local-first; sync é o WebDAV do usuário |
| Loja paga de plugins | Distribuição comunitária via `index.json` |
| Migração para outro editor | Custo de regressão (Milkdown/ProseMirror já integrado) supera o ganho |
| Suporte a runtimes legados (Windows 7) | Alvo é WebView2/WebKit moderno, `target: es2022` |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| GOV-01 | Phase 1 | Complete |
| GOV-02 | Phase 1 | Complete |
| GOV-03 | Phase 1 | Complete |
| GOV-04 | Phase 1 | Complete |
| GOV-05 | Phase 1 | Complete |
| GOV-06 | Phase 1.1 | Complete |
| GOV-07 | Phase 1.1 | Complete |
| GOV-08 | Phase 1.1 | Complete |
| BASE-01 | Phase 1 | Complete |
| BASE-02 | Phase 2 | Complete |
| BASE-03 | Phase 2 | Complete |
| CORE-01 | Phase 3 | Pending |
| CORE-02 | Phase 3 | Pending |
| CORE-03 | Phase 3 | Pending |
| QUAL-01 | Phase 4 | Pending |
| QUAL-02 | Phase 4 | Pending |
| QUAL-03 | Phase 4 | Pending |
| GOV-09 | Phase 1.2 | Complete |
| TOOL-04 | Phase 1.2 | Complete |
| TOOL-01 | Phase 5 | Pending |
| TOOL-02 | Phase 5 | Pending |
| TOOL-03 | Phase 5 | Pending |
