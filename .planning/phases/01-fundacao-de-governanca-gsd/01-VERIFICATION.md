---
phase: 01-fundacao-de-governanca-gsd
verified: 2026-12-29
status: passed
verifier: agent (Arena)
---

# Phase 1 Verification — Fundação de governança GSD

## Verificação automatizada

```bash
node .claude/gsd-core/bin/gsd-tools.cjs runtime-identity   # {"packageName":"@opengsd/gsd-core","version":"1.26.0"}
node .claude/gsd-core/bin/gsd-tools.cjs roadmap validate   # {"warnings": []}
node .claude/gsd-core/bin/gsd-tools.cjs init onboard       # needs_codebase_map: false
node .claude/gsd-core/bin/gsd-tools.cjs find-phase 1       # plan_count 4, summary_count 4
npm run gsd:verify                                         # PASS
npm test                                                   # (executado na Fase 2 como gate permanente)
```

## Success criteria do ROADMAP

| # | Critério | Status | Evidência |
|---|----------|--------|-----------|
| 1 | Instalação local + global aplicada, VERSION 1.26.0, `gsd-tools` executando | ✅ | `.claude/gsd-core/VERSION`, `~/.claude/skills`, `runtime-identity` |
| 2 | `.planning/` com PROJECT/REQUIREMENTS/ROADMAP/STATE + `codebase/` completo, lido pela CLI sem erro | ✅ | `roadmap validate` sem warnings; 7 arquivos em `codebase/` |
| 3 | `AGENTS.md` suficiente para um agente novo | ✅ (julgamento humano) | `AGENTS.md` com regras, laço, gates, via rápida, DoD |
| 4 | `npm run gsd:verify` passa e falha ao remover artefato | ✅ | teste destrutivo: mover `REQUIREMENTS.md` → exit 1 |
| 5 | `docs/gsd/` em pt-BR cobrindo instalação, fluxo, governança e comandos | ✅ | 4 documentos |

## UAT (o que precisa de olho humano)

1. **Legibilidade das regras** — abrir `AGENTS.md` e responder: "o que eu faço se o pedido for um bug de uma linha?" A resposta deve estar explícita na seção *Via rápida*.
2. **Adequação do roadmap** — as 5 fases refletem a prioridade real do mantenedor? Se não, `docs/gsd/FLUXO.md#repriorizar` explica como editar sem quebrar o parser.
3. **Idioma** — governança em pt-BR e produto em zh/en é a divisão desejada?

## Riscos residuais

- `.claude/` gitignored: clone limpo não traz os comandos; mitigado por `docs/gsd/INSTALACAO.md` e por `gsd:verify` avisar quando o motor não está instalado.
- Node 22 < 24 exigido pelo gsd-core: nenhum efeito observado, mas um update futuro do pacote pode passar a exigir 24 (registrado em `CONCERNS.md` #7).
