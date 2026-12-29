---
phase: 01-fundacao-de-governanca-gsd
plan: 04
subsystem: governance
tags: [agents-md, governance, verification, ci]

requires:
  - phase: 01-fundacao-de-governanca-gsd
    provides: ".planning/ e mapa de código"
provides:
  - "AGENTS.md (fonte canônica das regras, runtime-neutra)"
  - "docs/gsd/ com política, fluxo, instalação e comandos"
  - "npm run gsd:verify (verificador executável)"
  - "workflow de CI de governança em pull_request"
affects: [todas as atividades futuras]

tech-stack:
  added: ["node puro (sem dependências novas) para o verificador"]
  patterns: ["regra em texto + gate executável no mesmo commit"]

key-files:
  created: ["AGENTS.md", "CLAUDE.md", "docs/gsd/GOVERNANCA.md", "docs/gsd/FLUXO.md", "docs/gsd/INSTALACAO.md", "docs/gsd/COMANDOS.md", "scripts/gsd/verify.mjs", ".github/workflows/gsd-governance.yml"]
  modified: ["package.json"]

key-decisions:
  - "AGENTS.md é a fonte canônica porque .claude/ é gitignored e nem todo runtime lê CLAUDE.md"
  - "Verificador falha só em inconsistência estrutural; drift é aviso (evita falso positivo em trabalho em andamento)"
  - "Via rápida limitada a ≤2 arquivos e ≤80 linhas com registro retroativo obrigatório"

patterns-established:
  - "Antes de codar: fase + plano; depois de codar: SUMMARY + STATE"
  - "Todo PR roda `npm run gsd:verify`"

requirements-completed: [GOV-02, GOV-03, GOV-04]

coverage:
  - id: D1
    description: "Regras obrigatórias legíveis por qualquer agente"
    requirement: "GOV-02"
    verification:
      - kind: other
        ref: "AGENTS.md (regras + laço + gates + DoD)"
        status: pass
    human_judgment: true
    rationale: "Clareza e aplicabilidade das regras para um agente novo exigem leitura humana; o script só valida existência e estrutura."
  - id: D2
    description: "Verificador detecta artefato obrigatório ausente"
    requirement: "GOV-03"
    verification:
      - kind: e2e
        ref: "npm run gsd:verify (0 no estado atual; 1 ao remover REQUIREMENTS.md)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Via rápida documentada com limites objetivos"
    requirement: "GOV-04"
    verification:
      - kind: other
        ref: "docs/gsd/FLUXO.md#via-rápida"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-29
status: complete
---

# Phase 1: Fundação de governança GSD — Plan 04 Summary

**Regras viraram contrato: `AGENTS.md` define o método e `npm run gsd:verify` reprova quem sai dele.**

## Performance

- Duração: ~12 min

## Accomplishments

- `AGENTS.md`: 8 regras não negociáveis, laço de 5 passos com critério de saída, gates objetivos, via rápida com limites numéricos, matriz por tipo de atividade, DoD e comandos de verificação.
- `CLAUDE.md`: ponteiro fino (`@AGENTS.md` + notas do GSD) para não duplicar regra.
- `docs/gsd/`: GOVERNANCA (política e papéis), FLUXO (passo a passo por atividade, com prompts), INSTALACAO (local/global, outros runtimes, caminho sem Node, update/uninstall, troubleshooting), COMANDOS (mapa de comandos e artefatos).
- `scripts/gsd/verify.mjs`: 20+ checagens em Node puro, com `--status`, `--json`, `--strict`.
- `.github/workflows/gsd-governance.yml`: roda o verificador em PR.

## Notas

- O verificador também acusa plano executado sem `SUMMARY` e fase com `PLAN` sem `CONTEXT` (gate do discuss).
