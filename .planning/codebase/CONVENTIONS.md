---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Conventions

**Analysis Date:** 2026-12-29

## Idioma

- Código, comentários e strings de UI: **chinês** (produto) com identificadores em inglês.
- Documentação de produto: `README.md`/`ROADMAP.md` (zh) + `README.en.md`/`ROADMAP.en.md`/`plugin.en.md` (en).
- Documentos de governança deste fork (`.planning/`, `AGENTS.md`, `docs/gsd/`): **pt-BR**.

Regra prática: ao editar um arquivo, mantenha o idioma já usado nele; não traduza comentários existentes.

## Código TypeScript

- `strict: true`, `isolatedModules: true`, `noEmit: true` — o bundle é gerado só pelo Vite (esbuild), **sem type-check no pipeline**.
- Sem framework de UI: DOM imperativo, `document.createElement`, classes utilitárias CSS.
- Módulos de domínio pequenos e puros vivem em `src/core/`; se toca DOM/UX, vai para `src/ui/`, `src/tabs/`, `src/modes/`.
- Acesso a arquivo **nunca** direto: `src/core/fsSafe.ts`, `src/core/pathUtils.ts`, `src/core/sanitize.ts`.
- Estado persistido: helpers de `src/utils/sharedStore.ts` (plugin-store), evitando `localStorage` novo.
- Textos visíveis: `src/i18n.ts` (evite string hardcoded em componente; exceções existem, siga o arquivo vizinho).

## Rust (`src-tauri/src/main.rs`)

- Comandos expostos como `#[tauri::command]`, nomes `snake_case`, muitos com prefixo `flymd_` (compatibilidade).
- Erros retornam `Result<T, String>` com mensagem legível (aparece no frontend).
- `[profile.release] panic = "abort"` e configuração de tamanho/velocidade são decisões de performance — não alterar sem medir.

## Estilo de commit / histórico

- Mensagens em chinês, formato `动词: 描述` (ex.: `修复 Linux X11 启动崩溃并增加 AppImage 启动检查`).
- Releases: tag `vX.Y.Z` + entrada em `ROADMAP.md`/`ROADMAP.en.md` e `release-notes/`.
- A partir do bootstrap GSD: commits de planejamento usam prefixo `docs(gsd):` e commits de plano usam `feat(<fase>):`/`fix(<fase>):` com o ID do plano (ex.: `feat(p3): 03-01 extrai imagePaste`).

## Testes

- Padrão existente: `node --test`, sem dependência de framework; TS transpilado com `typescript.transpileModule` e executado em `node:vm` com `jsdom` para DOM.
- Cada teste novo deve falhar antes da correção (ver `docs/gsd/FLUXO.md`).

## O que NÃO fazer

- Não copiar arquivos de `agents/`/`commands/` do gsd-core manualmente (o instalador faz as transformações por runtime).
- Não commitar `.claude/` (gitignored) nem artefatos de build (`dist/`, `src-tauri/target/`).
- Não adicionar dependência pesada ao caminho de boot sem medir (Milkdown/pdfjs/mermaid já são lazy).
- Não renomear comandos Rust `flymd_*` sem atualizar o frontend e os plugins que os chamam.
