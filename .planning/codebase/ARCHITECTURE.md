---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Architecture

**Analysis Date:** 2026-12-29

## Pattern Overview

**Overall:** aplicação desktop híbrida (Tauri + webview), com frontend TypeScript monolítico-orquestrado, backend Rust como camada de sistema, e um sistema de plugins carregados em runtime a partir de `public/plugins/`.

**Key Characteristics:**
- Uma única entrada de frontend (`src/main.ts` → `index.html`) que orquestra todo o app.
- Backend Rust expõe 40 comandos `#[tauri::command]` usados via `invoke()` (arquivos, git, S3/ImgLa, HTTP XmlRpc, updates, janelas, Android SAF).
- Estado do usuário persistido via `@tauri-apps/plugin-store` (helpers em `src/utils/sharedStore.ts`).
- Extensões são HTML/JS carregados em `<webview>`/iframe isolado por `pluginHost.ts`, recebendo uma API de `context`.

## Layers

**Entrypoint / orquestração (`src/main.ts`, ~478 KB):**
- Purpose: boot do app, wiring de UI, modos de edição, atalhos, ciclo de vida de library/documento.
- Contains: inicialização, handlers de eventos globais, composição de componentes.
- Depends on: praticamente todo `src/core`, `src/ui`, `src/tabs`, `src/modes`, `src/extensions`.
- Used by: `index.html`.

**Core (`src/core/`, 40 arquivos):**
- Purpose: serviços sem UI — filesystem seguro, paths, temas, i18n, autosave, sanitização, mermaid, updates, proxy.
- Destaques: `fsSafe.ts`, `pathUtils.ts`/`pathCompare.ts`, `sanitize.ts`, `libraryFs.ts`, `startup.ts`, `autoSave.ts`, `networkProxy.ts`.
- Depende de: Tauri APIs; usado por todas as camadas de UI.

**Modos de edição (`src/modes/`):**
- Purpose: comportamento por modo — `sourceLineNumbers.ts`, `sourcePreviewSplit.ts`, `focusMode*.ts`, `stickyNote*.ts`.
- Invariante: cada modo novo precisa funcionar nos três alvos (src/preview/WYSIWYG) e em mobile.

**WYSIWYG (`src/wysiwyg/v2/`):**
- Purpose: integração Milkdown/ProseMirror, plugins próprios (`plugins/highlight.ts`, `tableMenu.ts`), transição silenciosa entre modos.
- Nota: `index.ts` tem ~106 KB; carregado como chunk separado (`wysiwyg` no `manualChunks`).

**UI (`src/ui/`, 14 arquivos):** diálogos e overhays (library settings, quick search, context menus, command palette, update overlay, outline dock).

**Tabs (`src/tabs/`):** `TabManager`, `TabBar`, undo manager de textarea e protocolo de transferência de aba entre janelas (`tabTransfer*.ts`).

**Extensions / Plugins (`src/extensions/`, 15 arquivos):**
- Purpose: host de plugins, menus/ribbon declarativos, marketplace (`market.ts`), WebDAV sync (`webdavSync.ts`, ~149 KB), ASR/transcrição.
- Contrato público documentado em `plugin.md` / `plugin.en.md`.

**Exportadores (`src/exporters/`):** `pdf.ts` (~39 KB, paginação + progresso), `docx.ts`, `wps.ts` (WPS/WebDAV).

**Uploader (`src/uploader/`):** S3 (`s3.ts`), ImgLa, PicList, config de store, diálogo de upload.

**Mobile (`src/mobile.ts`, `src/mobile.css`, comandos Rust `android_*`):**
- Purpose: adaptação de layout e acesso a arquivo no Android.
- **Atenção:** a UI mobile completa (toolbar flutuante, seleção, SAF dedicado) vive na branch `android`
  do upstream, que divergiu 141/364 commits deste `main`. Ver `.planning/reports/ANDROID-APK.md`.

**Janelas (`src/windows/`):** janelas de editor adicionais, drag ghost, estado de maximização.

**Backend Rust (`src-tauri/src/main.rs`):**
- Purpose: tudo que exige sistema operacional — IO de arquivo fora do escopo do plugin-fs, git CLI, HTTP com headers inseguros, S3 assinado, janelas, tray, updater, Android SAF.
- Nota: arquivo único de 2.881 linhas cobrindo ~40 comandos; candidato futuro a split por domínio (`fs`, `git`, `upload`, `window`, `android`).

## Data Flow

1. `index.html` carrega `/src/main.ts`; `startup.ts` resolve tema/idioma/config persistida.
2. Library aberta → `libraryFs.ts`/`fileTree.ts` leem diretório (comandos Rust `list_dir_any`, `flymd_list_markdown_files`).
3. Documento aberto → `TabManager` cria aba; modo define renderer (textarea+markdown-it, preview, Milkdown).
4. Salvar → `autoSave`/`fsSafe` → Tauri fs ou `write_text_file_any`.
5. Plugin ativado → `pluginHost` monta webview e injeta `context` (ribbon, menu, painel, API de doc).
6. Sync → `webdavSync` (cliente HTTP via plugin-http/Rust) com gate por sessão e log interno.

## Padrões arquiteturais observados

- **Host/guest com fronteira de segurança:** plugin nunca recebe acesso direto ao FS; passa por API do host.
- **Guard de sessão:** operações destrutivas/sincronização têm gate por tipo de sessão (biblioteca temporária vs. oficial).
- **Lazy loading por necessidade:** Milkdown, pdfjs, mermaid, katex e exportadores só entram quando usados (confirmar com `manualChunks`).
- **Sem framework de UI:** DOM imperativo + classes; nenhum React/Vue apesar de `jsx: react-jsx` no tsconfig (herança de template).
