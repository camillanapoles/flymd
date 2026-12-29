---
phase: 01-fundacao-de-governanca-gsd
plan: 03
subsystem: docs
tags: [codebase-map, onboarding, risk]

requires:
  - phase: 01-fundacao-de-governanca-gsd
    provides: ".planning/ inicializado"
provides:
  - "Mapa do código em .planning/codebase/ (7 documentos)"
  - "Inventário de riscos priorizado P0..P3"
affects: [Phase 2, Phase 3, Phase 4, Phase 5]

tech-stack:
  added: []
  patterns: ["investigação por comando reproduzível, não por memória do agente"]

key-files:
  created: [".planning/codebase/STACK.md", ".planning/codebase/ARCHITECTURE.md", ".planning/codebase/STRUCTURE.md", ".planning/codebase/CONVENTIONS.md", ".planning/codebase/TESTING.md", ".planning/codebase/INTEGRATIONS.md", ".planning/codebase/CONCERNS.md"]
  modified: []

key-decisions:
  - "Riscos numerados com evidência (arquivo/linha de comando) para permitir auditoria"
  - "Sem lint/format foi registrado como dívida (P2) em vez de corrigido agora — fora do escopo da fase"

patterns-established:
  - "Cada documento do mapa cita o comando que comprova o número"

requirements-completed: [BASE-01, BASE-03]

coverage:
  - id: D1
    description: "Mapa de código completo e datado"
    requirement: "BASE-01"
    verification:
      - kind: other
        ref: "ls .planning/codebase (7 arquivos com Analysis Date)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Riscos priorizados e ligados a fases"
    requirement: "BASE-03"
    verification:
      - kind: other
        ref: ".planning/codebase/CONCERNS.md (15 itens, P0..P3)"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-29
status: complete
---

# Phase 1: Fundação de governança GSD — Plan 03 Summary

**Repositório mapeado: 136 arquivos em `src/`, `main.ts` de 477 KB, 40 comandos Rust, e 15 riscos classificados.**

## Performance

- Duração: ~10 min

## Accomplishments

- `STACK.md`: versões reais (Tauri 2, Vite 5, Milkdown 7.17, TS 5.4 strict, Node 22 local vs Node 20 no CI).
- `ARCHITECTURE.md`: camadas core/ui/tabs/modes/extensions/wysiwyg/exporters + fluxo de dados do boot ao plugin.
- `STRUCTURE.md`: árvore anotada + tabela dos 10 maiores arquivos.
- `CONVENTIONS.md`: idioma (zh/en no código, pt-BR na governança), padrões de FS seguro, convenção de commit.
- `TESTING.md`: infra `node --test` + `jsdom` + `vm`, 3 arquivos, lacunas e estratégia.
- `INTEGRATIONS.md`: WebDAV, S3, ImgLa, PicList, blogs, LLM, push, marketplace, 40 comandos Tauri.
- `CONCERNS.md`: 15 itens com prioridade, evidência e encaminhamento.

## Notas

- Descoberta relevante para as próximas fases: `tsc` não roda em lugar nenhum — o build (esbuild) não checa tipos apesar de `strict: true`.
