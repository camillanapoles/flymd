# Concerns / Riscos

**Analysis Date:** 2026-12-29
**Prioridade:** P0 = bloqueia trabalho seguro · P1 = risco alto · P2 = dívida relevante · P3 = higiene

| # | Prio | Concern | Evidência | Encaminhamento |
|---|------|---------|-----------|----------------|
| 1 | P0 | `src/main.ts` com 477.789 bytes (≈13k linhas) concentra boot, UI e regras de negócio | `wc -c src/main.ts` | Fase 3 — extração incremental por domínio, um domínio por plano |
| 2 | P0 | Nenhuma verificação de tipo no pipeline: `tsc` não está em script nem CI; o build é só esbuild | `package.json`, `tsconfig.json` (`noEmit`) | Fase 2 — adicionar `npx tsc --noEmit` como passo de verificação |
| 3 | P1 | CI não roda `npm test`; 3 arquivos de teste cobrem pouca coisa | `.github/workflows/build.yml` | Fase 4 — job de teste em PR |
| 4 | P1 | Áreas críticas sem teste: `webdavSync.ts` (149 KB), `pluginHost.ts` (88 KB), `wysiwyg/v2/index.ts` (106 KB), `exporters/pdf.ts` | lista de tamanhos | Fases 3 e 4 |
| 5 | P1 | `panic = "abort"` + config de release sensível a performance sem benchmark registrado | `src-tauri/Cargo.toml` | Fase 2 — registrar baseline de boot (medido) |
| 6 | P1 | Sincronização WebDAV pode apagar dados se a detecção de "remoto vazio" falhar | histórico v1.4.3 (correções repetidas) | Fase 4 — teste de regressão do gate de sessão |
| 7 | P2 | Divergência de versão de Node: dev 22, CI 20, gsd-core pede 24 (`EBADENGINE`) | workflows + instalação do gsd-core | Fase 5 — `engines` + alinhamento |
| 8 | P2 | `assetProtocol.scope.allow` inclui `"**"` (acesso irrestrito) e `csp: null` no `tauri.conf.json` | `src-tauri/tauri.conf.json` | Fase 5 — revisão de hardening |
| 9 | P2 | Licença inconsistente: `package.json` = `LicenseRef-flyMD-NC-1.0`, README = badge GPL-3.0 | `package.json`, `README.md` | Fase 5 — decisão do mantenedor e ajuste de textos |
| 10 | P2 | `ROADMAP.md`/`ROADMAP.en.md` têm 88 KB cada e são changelog puro, sem roadmap de produto | `wc -c ROADMAP*.md` | v2 (`HYG-02`) |
| 11 | P2 | Sem lint/format (ESLint/Prettier/rustfmt/clippy) → estilo heterogêneo em arquivos grandes | ausência de configs | Fase 5 (avaliar custo/benefício em arquivos de 100 KB+) |
| 12 | P3 | `.gitignore` com dezenas de entradas pessoais, duplicatas e até `.gitignore` listado dentro dele | `.gitignore` | v2 (`HYG-01`) |
| 13 | P3 | `jsx: react-jsx` no `tsconfig.json` sem React no projeto (herança de template) | `tsconfig.json` | Fase 5 — remover |
| 14 | P3 | `dist/` não é versionado, mas `index.json` (marketplace) é editado manualmente sem validação de schema | `index.json`, `schema2.json` | v2 — validar `index.json` contra `schema2.json` em CI |
| 15 | P3 | `.claude/` gitignored: a instalação do gsd-core não é versionada (por design), então um clone limpo não tem os comandos | `.gitignore` | Mitigado por `docs/gsd/INSTALACAO.md` + `npm run gsd:verify` |

## Regra de governança associada

Nenhum item P0/P1 pode entrar em `Execute` sem plano (`PLAN.md`) que declare arquivos modificados e
critério de verificação. Ao fechar um item, atualize esta tabela e registre a decisão em
`.planning/PROJECT.md` (Key Decisions) + `.planning/STATE.md`.
