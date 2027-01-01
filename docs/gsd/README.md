# GSD no flymd — índice

Método de trabalho deste repositório: **GSD Core** (`@opengsd/gsd-core` 1.26.0) — laço
Discutir → Planejar → Executar → Verificar → Entregar, com artefatos versionados em `.planning/`.

| Documento | Leia quando |
|-----------|-------------|
| [`../../AGENTS.md`](../../AGENTS.md) | **sempre, primeiro** — regras obrigatórias para qualquer agente |
| [`GOVERNANCA.md`](GOVERNANCA.md) | quer entender política, papéis, níveis de rigor e enforcement |
| [`FLUXO.md`](FLUXO.md) | vai executar uma atividade e precisa do passo a passo com prompts |
| [`INSTALACAO.md`](INSTALACAO.md) | precisa instalar, atualizar, remover ou diagnosticar o motor |
| [`COMANDOS.md`](COMANDOS.md) | quer o mapa de comandos (slash e CLI) e de artefatos |
| [`AUTOMACAO.md`](AUTOMACAO.md) | quer entender o pipeline (blocos SHA256, cache verificado, gate, monitor, automerge) |

## Estado atual do projeto

- Planejamento: [`.planning/`](../../.planning/) — PROJECT, REQUIREMENTS, ROADMAP, STATE
- Mapa do código: [`.planning/codebase/`](../../.planning/codebase/)
- Fase atual: veja `.planning/STATE.md` (ou rode `npm run gsd:status`)

## Comandos rápidos

```bash
npm run gsd:verify     # integridade da governança (exit 1 em falha)
npm run gsd:status     # resumo + próximo passo
npm run gsd:progress   # visão da CLI do GSD
node scripts/ci/blocks.mjs --status   # blocos verificados por SHA256
node scripts/ci/blocks.mjs --plan     # o que o CI vai executar neste diff
```

## Estrutura mental

```
.planning/            ← memória do projeto (versionada)
├── PROJECT.md          o que é, core value, restrições, decisões
├── REQUIREMENTS.md     o que precisa ser verdade (REQ-xx)
├── ROADMAP.md          fases, goals e critérios de sucesso
├── STATE.md            onde paramos (digest, ≤100 linhas)
├── config.json         configuração do GSD
├── codebase/           mapa do código existente (7 documentos)
├── phases/XX-nome/     CONTEXT → PLAN → SUMMARY → VERIFICATION
└── todos/              ideias pendentes e registro da via rápida
```

O motor (`.claude/`) **não** é versionado: é reinstalável e específico de máquina.

## Ambiente e skills

O ambiente do agente (motor GSD + skills vendorizadas) tem documento e registro próprios:
[`AMBIENTE.md`](AMBIENTE.md) e `.github/gsd/environment.json`. Verificação:
`node scripts/gsd/bootstrap-env.mjs --check` (incluso no `npm run gsd:verify`).

## Julgamento e decisões

Dúvida se resolve por escrito: [`JULGAMENTO.md`](JULGAMENTO.md) define tiers (T0/T1/T2), rubrica,
contra-argumento obrigatório e gatilho de revisão. Registros em `.planning/decisions/`, validados por
`node scripts/gsd/decision.mjs check` (incluso no `npm run gsd:verify`).
