# flymd (FlyMD)

## What This Is

Editor Markdown local-first de alta performance, escrito em TypeScript sobre Tauri 2 (Rust) + Vite, com
modos de edição src/preview/WYSIWYG, biblioteca de documentos com árvore de arquivos, exportação
(PDF/DOCX), sincronização WebDAV e um sistema de extensões/plugins carregados em runtime.
É distribuído como app desktop (Windows / Linux / macOS) e Android (beta), com plugins embutidos
(AI 助手, pdf2doc, Git 版本管理, 图床相册, 文档脑图, 待办推送).

## Core Value

Abrir e editar um documento Markdown em milissegundos, offline, sem perder uma linha do que o
usuário escreveu. Toda decisão que ameace latência de inicialização, integridade de arquivo em disco
ou funcionamento offline é rejeitada por padrão.

## Business Context

- **Customer**: usuários de Markdown que querem um editor desktop rápido e local-first (comunidade open source, distribuição via GitHub Releases / winget / Telegram).
- **Revenue model**: nenhum (projeto de autor único, licença não comercial no `package.json`).
- **Success metric**: adoção por downloads + retenção de uso diário; hoje medida indiretamente pelo contador de downloads das Releases.
- **Strategy notes**: funcionalidades entram majoritariamente por plugins; o núcleo (`src/main.ts`) deve permanecer o menor possível.

## Requirements

### Validated

<!-- Entregue e confirmado em uso. -->

- [x] Edição com alternância entre modo código, leitura e WYSIWYG — base do produto, em uso desde v1.0
- [x] Biblioteca local com árvore de arquivos, múltiplas raízes e watchers — v1.2.x
- [x] Exportação PDF/DOCX com overlay de progresso — v1.2.5
- [x] Sincronização WebDAV com log interno e gate por sessão — v1.2.3 / v1.4.3
- [x] Sistema de plugins com Ribbon, menus e host isolado — v1.2.2

### Active

<!-- Escopo atual — o que o roadmap deste milestone entrega. -->

- [ ] Governança GSD Core aplicada a toda atividade do repositório (`.planning/`, `AGENTS.md`, verificador)
- [ ] Mapa de código e baseline técnico registrados em `.planning/codebase/`
- [ ] Redução do monólito `src/main.ts` (≈478 KB, ~13k linhas) em módulos coesos com testes de regressão
- [ ] Cobertura de teste de regressão para os três modos de edição e para os exportadores
- [ ] Toolchain alinhado (Node/npm, `engines`, CI vs. máquina local) e build Android reproduzível

### Out of Scope

- Backend/servidor próprio — o produto é local-first; sync é WebDAV do usuário
- Loja de plugins com pagamento — plugins são distribuídos via `index.json` comunitário
- Reescrever o editor fora do Milkdown — o custo de regressão supera o ganho
- Suporte a Windows 7 / WebView antigo — alvo é WebView2/WebKit moderno (`target: es2022`)

## Context

- Repositório brownfield: ~136 arquivos em `src/`, backend Rust de 2.881 linhas em `src-tauri/src/main.rs`.
- Interface e documentação em chinês (produto) e inglês (README.en.md, ROADMAP.en.md, plugin.en.md). Documentos de governança/planejamento são escritos em pt-BR para o mantenedor deste fork.
- Plugins embutidos vivem fora de `src/` (pasta `public/`) e são carregados via `pluginHost.ts`; o contrato deles está documentado em `plugin.md` (74 KB).
- CI (`.github/workflows/build.yml`) builda Windows/Linux/macOS em tags `v*` e usa Node 20 — divergente do Node 22 usado em desenvolvimento.
- Sem framework de teste além de `node --test` + `jsdom` (3 arquivos em `tests/`).

## Constraints

- **Performance**: inicialização não pode regredir (meta declarada: DOM pronto em ~5 ms; 80 mil caracteres sem travar) — qualquer mudança no caminho de boot precisa de medição antes/depois.
- **Compatibilidade**: qualquer alteração de UI/core precisa funcionar em Windows (WebView2), Linux (WebKitGTK), macOS (WKWebView) e Android.
- **Integridade de dados**: operações de arquivo passam por `src/core/fsSafe.ts` e `pathUtils.ts`; nunca escrever caminho vindo de plugin sem sanitização (`src/core/sanitize.ts`).
- **Licença**: `package.json` declara `LicenseRef-flyMD-NC-1.0`, enquanto o README exibe badge GPL-3.0 — divergência pendente de decisão do mantenedor.
- **Toolchain**: Node ≥ 20 no CI, Node 22 no ambiente atual; `@opengsd/gsd-core` pede Node ≥ 24 (funciona em 22, avisa `EBADENGINE`).
- **Idioma**: código e comentários em chinês/inglês seguem o padrão existente; novos docs de governança em pt-BR.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Adotar GSD Core (`@opengsd/gsd-core`) como método de trabalho | Contexto degrada em sessões longas; artefatos em disco dão memória entre sessões | — Pending |
| Instalação híbrida: `--claude --local` + `--claude --global` | Local dá comandos/agentes por projeto; global evita repetir setup em outros repos | ✓ Good |
| Governança materializada em `AGENTS.md` (runtime-neutro) além de `.claude/` | `.claude/` é gitignored neste repo; agentes não-Claude (Codex/Cursor/Copilot/Arena) leem `AGENTS.md` | ✓ Good |
| Planejamento vive em `.planning/` versionado | Sobrevive a troca de branch/worktree e a novas sessões de agente | ✓ Good |
| Não vendorizar o motor do GSD no Git | São ~920 arquivos / 20 MB por escopo, reinstaláveis por um comando | ✓ Good |
| Abordagem do `main.ts`: fatiar por domínio com testes antes | Arquivo único concentra risco; refatorar sem rede de testes é pior que o problema | — Pending |

---
*Last updated: 2026-12-29 após onboarding GSD (bootstrap de governança)*
