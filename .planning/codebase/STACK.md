---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Stack

**Analysis Date:** 2026-12-29

## Runtime & Frameworks

| Camada | Tecnologia | Versão | Onde |
|--------|-----------|--------|------|
| Shell desktop | Tauri | 2.x | `src-tauri/` |
| Backend | Rust (edition 2021, `rust-version = 1.70`) | — | `src-tauri/src/main.rs` (2.881 linhas, 40 `#[tauri::command]`) |
| Frontend build | Vite | ^5.0.0 | `vite.config.ts` |
| Linguagem front | TypeScript | ^5.4.0, `strict: true` | `src/**/*.ts` |
| Editor WYSIWYG | Milkdown (Crepe, kit, presets commonmark/gfm, automd, math) | ^7.17.1 | `src/wysiwyg/v2/` |
| Markdown → HTML | markdown-it + plugins (footnote, katex) | ^13.0.2 | `src/plugins/` |
| Sanitização | DOMPurify | ^3.0.0 | `src/core/sanitize.ts` |
| Highlight de código | highlight.js | ^11.9.0 | via markdown-it |
| Matemática | KaTeX | ^0.16.10 | `src/plugins/markdownItKatex.ts`, `src/utils/katexNormalize.ts` |
| Diagramas | Mermaid | ^11.10.0 | `src/core/mermaid.ts`, `mermaidConfig.ts` |
| PDF leitura | pdfjs-dist | ^5.4.394 | plugins `pdf2doc` / `batch-pdf` |
| PDF escrita | html2pdf.js + canvg | ^0.10.1 / ^4.0.3 | `src/exporters/pdf.ts` |
| DOCX | html-docx-js, html-to-docx | ^0.3.1 / ^1.8.0 | `src/exporters/docx.ts` |
| Demais | js-yaml, pinyin-pro | ^4.1.1 / ^3.27.0 | `src/` |

## Tauri Plugins (frontend + Rust)

`@tauri-apps/api` ^2, `plugin-dialog`, `plugin-fs` (feature `watch`), `plugin-http` (feature `unsafe-headers`), `plugin-opener`, `plugin-store`, `plugin-window-state` (Rust side).

## Backend (Rust) — dependências relevantes

`tauri` (feature `protocol-asset`), `reqwest` 0.12 (`rustls-tls`, `stream`, `json`, `multipart`), `aws-sdk-s3` + `aws-config`, `hmac`/`sha2`/`hex` (assinatura S3/ImgLa), `tokio` (`macros`, `rt-multi-thread`), `trash`, `chrono`, `windows` 0.58 (só `cfg(windows)`).
`[profile.release] panic = "abort"` — comentário no `Cargo.toml` proíbe mexer sem medir impacto de boot.

## Dev / Test

- Testes: `node --test tests/*.test.mjs` (Node nativo, sem framework) + `jsdom` ^27 + `typescript.transpileModule` + `node:vm` para carregar módulos TS.
- Type check: `tsc` **não** está em nenhum script; `tsconfig.json` existe com `noEmit: true`, `strict: true`, `include: ["src"]`.
- Lint/format: **não há** ESLint, Prettier, Biome, `.editorconfig`, rustfmt ou clippy configurados.
- Ícones: `scripts/ensure-icons.cjs` roda como `pretauri:dev` / `pretauri:build`.

## Toolchain observada

- Node 22.22.3 / npm 10.9.8 no ambiente de desenvolvimento; CI usa **Node 20** (`.github/workflows/build.yml`, `android-build.yml`).
- `package.json` **não declara** `engines`.
- `@opengsd/gsd-core@1.26.0` pede Node ≥ 24 — roda em 22 com aviso `EBADENGINE` (ver `.planning/codebase/CONCERNS.md`).

## Trilha Android (estado real)

- O APK **não é construído a partir deste `main`**. Ele vem de uma branch `android` do upstream, com
  tags `android-v0.x.y` (última: **2026-01-16**). Ver `.planning/reports/ANDROID-APK.md`.
- Toolchain fixada no CI Android: **NDK 26.1.10909125**, **JDK 17**, **Node 20**; `src-tauri/gen/android`
  é gerado no build (não versionado).
- Assinatura release: `ANDROID_KEYSTORE_*` / `TAURI_PRIVATE_KEY` (segredos); keystore fora do repo.
- O que existe aqui de mobile: `src/mobile.ts`, `src/mobile.css` e comandos Rust `android_*`
  (SAF: `android_pick_document`, `android_create_document`, `android_read_uri`, `android_write_uri`,
  `android_persist_uri_permission`).

## Plataformas alvo

Windows (WebView2), Linux (WebKitGTK, incluindo AppImage), macOS (WKWebView, universal), Android (beta, workflow manual `android-build.yml`). Build front `target: es2022`, `base: './'`.
