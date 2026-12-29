---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Structure

**Analysis Date:** 2026-12-29

## Layout de diretórios

```
flymd/
├── index.html                  # única entrada do webview
├── vite.config.ts              # base './', CSP de dev, manualChunks (milkdown, katex, mermaid, pdfjs, docx, ...)
├── tsconfig.json               # strict, noEmit, include ["src"]
├── package.json                # scripts dev/build/test/tauri; SEM engines
├── src/
│   ├── main.ts                 # ⚠ 477.789 bytes — orquestrador + lógica de UI
│   ├── decorate.ts, dialog.ts, fileTree.ts, html2md.ts, i18n.ts, icons.ts,
│   │   imePatch.ts, mobile.ts, platform-integration.ts
│   ├── core/        (40)       # serviços sem UI (fsSafe, sanitize, theme, autosave, mermaid, update*, path*)
│   ├── ui/          (14)       # diálogos, menus, overlays, command palette
│   ├── tabs/         (9)       # TabManager/TabBar, undo, transferência entre janelas
│   ├── modes/        (9)       # source line numbers, split, focus mode, sticky note
│   ├── extensions/  (15)       # pluginHost, pluginRuntimeHost, menu/ribbon, market, webdavSync, ASR
│   ├── wysiwyg/v2/   (9+3)     # Milkdown: index.ts (106 KB), plugins/, tableMenu
│   ├── exporters/    (3)       # pdf, docx, wps
│   ├── uploader/     (7)       # s3, imgla, piclist, upload dialog
│   ├── utils/       (10)       # store compartilhado, imagens, clipboard, escape, indentation
│   ├── windows/      (3)       # janelas de editor, drag ghost, maximização
│   └── plugins/      (3)       # plugins markdown-it (footnote, katex, strongBoundaryCompat)
├── src-tauri/
│   ├── src/main.rs             # 2.881 linhas, 40 comandos
│   ├── Cargo.toml              # tauri 2, aws-sdk-s3, reqwest rustls, trash, windows 0.58
│   ├── tauri.conf.json         # identificador com.flymd, capabilities main-fs-user-files
│   └── build.rs
├── public/
│   ├── drag-ghost.html
│   └── plugins/  (29)          # plugins embutidos (ai-assistant, ai-novel, pdf2doc, git-history, ...)
├── tests/          (3)         # editor-regressions, library-regressions, table-plugin (.test.mjs)
├── scripts/        (4)         # ensure-icons.cjs, geradores de ícone Python, teste AppImage Linux
├── .github/workflows/          # build.yml (tags v*), android-build.yml (manual)
├── docs/gsd/                   # governança GSD (pt-BR) — criado no bootstrap
├── .planning/                  # artefatos GSD (versionado)
└── .claude/                    # instalação local do gsd-core (GITIGNORED)
```

## Maiores arquivos de código (risco × tamanho)

| Bytes | Arquivo |
|------:|---------|
| 477.789 | `src/main.ts` |
| 149.308 | `src/extensions/webdavSync.ts` |
| 106.297 | `src/wysiwyg/v2/index.ts` |
| 87.881 | `src/extensions/pluginHost.ts` |
| 85.126 | `src/theme.ts` |
| 59.780 | `src/i18n.ts` |
| 58.443 | `src/fileTree.ts` |
| 48.700 | `src/extensions/extensionsPanel.ts` |
| 38.925 | `src/exporters/pdf.ts` |
| 35.901 | `src/tabs/TabBar.ts` |

## O que **não** está versionado (e por isso não vem no clone)

| Caminho | Motivo | Consequência |
|---------|--------|--------------|
| `src-tauri/gen/` (inclui `gen/android`) | gerado por `tauri android init` | projeto Gradle nasce no build; sem NDK/JDK nas versões fixas, o build Android quebra |
| `flymd-release.jks` (keystore) | segredo de assinatura | fork gera no máximo APK **debug** (`CONCERNS.md` #18) |
| `.claude/` | motor do GSD, reinstalável | clone limpo não tem `/gsd-*` até reinstalar |
| `dist/`, `src-tauri/target/` | artefatos de build | — |

Para a trilha mobile ver `.planning/reports/ANDROID-APK.md`.

## Convenções de nomes

- Arquivos: `camelCase.ts`; componentes de classe em PascalCase (`TabManager.ts`, `TabBar.ts`).
- Subpastas por domínio funcional (`core`, `ui`, `tabs`, `modes`, `extensions`, `exporters`, `uploader`).
- Plugins embutidos: `public/plugins/<kebab-case>/` com seu próprio `manifest`/JS; publicados também via `index.json` (marketplace comunitário).

## Entry points

| Ponto | Arquivo |
|-------|---------|
| Frontend | `index.html` → `src/main.ts` |
| Build web | `npm run build` (Vite) → `dist/` |
| Desktop | `npm run tauri:dev` / `tauri:build` (`pretauri:*` roda `scripts/ensure-icons.cjs`) |
| Testes | `npm test` → `tests/*.test.mjs` |
| CI | `.github/workflows/build.yml` (tags `v*`), `android-build.yml` (manual) |
