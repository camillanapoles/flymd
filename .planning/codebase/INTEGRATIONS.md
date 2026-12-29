---
last_mapped_commit: 338c7ac0f25fd538a9a3528ce55c399833770991
last_mapped_at: 2026-12-29
---
# Integrations

**Analysis Date:** 2026-12-29

## Serviços externos

| Serviço | Tipo | Onde | Observações |
|---------|------|------|-------------|
| WebDAV (usuário) | sync de biblioteca | `src/extensions/webdavSync.ts` (~149 KB), `src/exporters/wps.ts` | Gate por sessão; log interno; remoto configurável por biblioteca |
| S3 / compatíveis | upload de imagem | `src/uploader/s3.ts`, Rust `upload_to_s3`/`presign_put` (`aws-sdk-s3`, `hmac`) | Presign PUT, credenciais no store |
| ImgLa | upload/galeria | `src/uploader/imgla.ts`, Rust `flymd_imgla_*` | auth, álbuns, estratégias |
| PicList | upload | Rust `flymd_piclist_upload` | protocolo PicList |
| Typecho / WordPress / Halo | publicação | `src/exporters/`, Rust `http_xmlrpc_post` | XML-RPC (Halo via API própria) |
| AI 助手 / AI 小说引擎 | LLM | `public/plugins/ai-assistant`, `public/plugins/ai-novel`, Rust `ai_novel_api` | Chave do usuário; modelos gratuitos embutidos |
| xxtui / 微信 / 钉钉 / 飞书 / e-mail / SMS | push de TODO | `public/plugins/xxtui-todo-push` | multi-canal |
| GitHub Releases | atualização | Rust `check_update` | `src/core/updateCheckPrefs.ts`, `updateUtils.ts`; pode ser desligado nas preferências |
| Marketplace comunitário | plugins | `index.json` (raiz) + `src/extensions/market.ts` | Download/instalação de plugins de terceiros |
| flymd-RAG | índice semântico | `public/plugins/flymd-RAG` | busca `::termo` na library sidebar |
| MinerU | parsing PDF | `public/plugins/mineru` | serviço local/remoto |
| Blinko, Outline-like (blinko-snap) | notas | `public/plugins/blinko-snap` | — |

## Superfícies Tauri expostas (40 comandos)

Grupos: `fs` (`read_text_file_any`, `write_text_file_any`, `list_dir_any`, `flymd_list_markdown_files`, `move_to_trash`, `force_remove_path`, Android SAF `android_*`), `git` (`git_status_summary`, `git_file_history`, `git_file_diff`, `git_init_repo`, `git_commit_snapshot`, `git_restore_file_version`), `upload` (S3/ImgLa/PicList + registro local de imagens enviadas), `http` (`http_xmlrpc_post`, `ai_novel_api`), `system` (`get_platform`, `get_cli_args`, `get_virtual_screen_size`, `get_network_proxy`, `set_network_proxy`, `check_update`, `run_installer`, `open_as_sticky_note`, `get_pending_open_path`).

## Integração Android (SAF)

Cinco comandos Rust dão acesso a arquivo no Android via Storage Access Framework:
`android_pick_document`, `android_create_document`, `android_read_uri`, `android_write_uri`,
`android_persist_uri_permission`. No lado TS o consumo da trilha mobile plena
(`src/platform/androidSaf.ts`, `androidLibrary.ts`) **não existe neste `main`** — está na branch
`android` do upstream. Ver `.planning/reports/ANDROID-APK.md`.

## Fronteiras e riscos

- **HTTP inseguro:** `tauri-plugin-http` com `unsafe-headers` + `reqwest` com `rustls-tls`; proxy do usuário é aplicado em `src/core/networkProxy.ts` (que já não reescreve `window.fetch` globalmente — decisão v1.4.2, não regredir).
- **CSP:** `vite.config.ts` define CSP de dev permissiva (`unsafe-eval`, `wasm-unsafe-eval`, `connect-src http: https: ws:`); `tauri.conf.json` usa `"csp": null`. Qualquer endurecimento precisa testar KaTeX, Mermaid, pdfjs (usa wasm/worker) e plugins.
- **Plugins de terceiros:** código arbitrário carregado do marketplace — todo acesso a FS/HTTP deve passar pelas APIs do host; revisar `pluginHost.ts` antes de ampliar a API.
- **Escopo de asset protocol:** `allow: ["$APP/**", ..., "**"]` no `tauri.conf.json` é efetivamente irrestrito — candidato a revisão.

## Credenciais

Nunca commitar: chaves S3/ImgLa/PicList, tokens de blog, chaves de LLM. Ficam no `plugin-store` do usuário. `.env*` está gitignored (`.env.example` é o modelo).
