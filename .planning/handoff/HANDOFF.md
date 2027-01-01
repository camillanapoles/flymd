# Handoff do ciclo — 2027-01-01

> Snapshot: HEAD `7e95e7c5` · branch `arena/eb7e5c8c-flymd` · gerado em 2027-01-01T17:13:27.644Z
> Este handoff descreve o código em `HEAD` acima. Commit em `src/`, `src-tauri/`, `package.json` ou workflows o invalida — a abertura de sessão cobra (`npm run gsd:env`).

Fase atual: **3** · itens coletados: **26** · bloqueados: **0**

## Próximas ações (prioridade = impacto × dependência)

| # | Ação | Tipo | Prioridade | Score | Depende de | Fonte |
|---|------|------|-----------|------:|-----------|-------|
| 1 | Decidir o futuro da trilha Android (APK congelado desde 2026-01-16) | todo | P1 | 114 | — | `.planning/todos/pending/2026-12-29-android-track.md` |
| 2 | Cobertura de teste fina (3 arquivos) — mas desde 2026-12-29 o `npm test` roda em todo PR (gate por blocos) e está verde | risco | P1 | 111 | — | `.planning/codebase/CONCERNS.md` |
| 3 | Áreas críticas sem teste: `webdavSync.ts` (149 KB), `pluginHost.ts` (88 KB), `wysiwyg/v2/index.ts` (106 KB), `exporters/pdf.ts` | risco | P1 | 111 | — | `.planning/codebase/CONCERNS.md` |
| 4 | `panic = "abort"` + config de release sensível a performance sem benchmark registrado | risco | P1 | 111 | — | `.planning/codebase/CONCERNS.md` |
| 5 | Sincronização WebDAV pode apagar dados — *mitigado em 2027-01-01*: listagem vazia com manifesto cheio agora aborta a rodada (`webdavPlanRule | risco | P1 | 111 | — | `.planning/codebase/CONCERNS.md` |
| 6 | Dano de merge acumulado em `src/main.ts`: blocos de código colados no lugar errado (139 linhas dentro do laço de hash do Mermaid, funções de | risco | P1 | 111 | — | `.planning/codebase/CONCERNS.md` |
| 7 | Trilha Android congelada: último APK `android-v0.1.6` em 2026-01-16; o app mobile vive numa branch `android` divergente (141 à frente / 364  | risco | P1 | 111 | — | `.planning/codebase/CONCERNS.md` |
| 8 | Desmonte incremental do main.ts — In progress | fase | P1 | 111 | — | `.planning/ROADMAP.md` |

## Fechamento do ciclo

- [ ] `npm test` e `npm run build` verdes no commit do ciclo
- [ ] `npm run typecheck` sem regressão (ratchet)
- [ ] `npm run gsd:verify` verde
- [ ] decisões novas registradas em `.planning/STATE.md`
- [ ] PR com o resultado do ciclo e a próxima ação priorizada
