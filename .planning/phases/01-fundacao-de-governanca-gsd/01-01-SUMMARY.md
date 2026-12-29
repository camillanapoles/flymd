---
phase: 01-fundacao-de-governanca-gsd
plan: 01
subsystem: infra
tags: [gsd-core, claude-code, hooks, installer]

requires: []
provides:
  - "gsd-core 1.26.0 instalado local (.claude/) e global (~/.claude)"
  - "gsd-tools executável em Node 22"
affects: [todas as fases seguintes]

tech-stack:
  added: ["@opengsd/gsd-core@1.26.0 (via npx, não é dependência do package.json)"]
  patterns: ["instalação por instalador oficial, nunca cópia manual de agents/commands"]

key-files:
  created: [".claude/ (gitignored)", "~/.claude/"]
  modified: []

key-decisions:
  - "Escopo híbrido local+global evita repetir setup e permite customização por projeto"
  - "--relative-includes no escopo local protege contra múltiplos git worktrees"

patterns-established:
  - "Reinstalação é sempre `npx @opengsd/gsd-core@latest` com as mesmas flags"

requirements-completed: [GOV-01, GOV-02]

coverage:
  - id: D1
    description: "Motor GSD instalado nos dois escopos"
    requirement: "GOV-01"
    verification:
      - kind: other
        ref: "test -f .claude/gsd-core/VERSION && cat .claude/gsd-core/VERSION"
        status: pass
    human_judgment: false
  - id: D2
    description: "CLI responde runtime-identity sem erro de build"
    requirement: "GOV-01"
    verification:
      - kind: other
        ref: "node .claude/gsd-core/bin/gsd-tools.cjs runtime-identity"
        status: pass
    human_judgment: false

duration: 4min
completed: 2026-12-29
status: complete
---

# Phase 1: Fundação de governança GSD — Plan 01 Summary

**gsd-core 1.26.0 instalado em `.claude/` (repo) e `~/.claude/` (home), com `gsd-tools` funcional sob Node 22.**

## Performance

- Duração: ~4 min
- Execução: dois comandos `npx`, sem intervenção manual

## Accomplishments

- Instalação local com `--claude --local --relative-includes`: 923 arquivos, 20 MB, hooks registrados em `.claude/settings.local.json`.
- Instalação global com `--claude --global`: skills em `~/.claude/skills`, statusline configurado.
- `gsd-tools runtime-identity` → `{"packageName":"@opengsd/gsd-core","version":"1.26.0"}`.

## Notas / observações

- Node local é 22.22.3 e o pacote declara `>=24` → aviso `EBADENGINE` na instalação, sem efeito prático observado.
- `.claude/` permanece gitignored (decisão consciente: motor reinstalável, não versionado).
